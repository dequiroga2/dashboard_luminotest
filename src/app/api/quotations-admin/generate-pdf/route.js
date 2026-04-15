import pool from '@/lib/db';
import { NextResponse } from 'next/server';
import { requireDashboardApiAuth } from '@/lib/dashboard-auth-api';

const PDF_SERVER_URL = process.env.PDF_SERVER_URL || 'http://localhost:3001';

export async function POST(request) {
  const auth = await requireDashboardApiAuth('quotations');
  if (!auth.ok) return auth.response;

  try {
    const { id } = await request.json();
    if (!id) {
      return NextResponse.json({ success: false, error: 'id es obligatorio' }, { status: 400 });
    }

    // ── 1. Quotation header + client info (with primary contact) ────────────
    const [[q]] = await pool.query(
      `SELECT q.id, q.type, q.status, q.total, q.notes,
              cl.id AS client_id,
              COALESCE(NULLIF(TRIM(cl.company_name), ''), cl.name) AS company_name,
              cl.nit, cl.address, cl.phone, cl.city,
              pc.name  AS primary_contact_name,
              pc.email AS primary_contact_email
       FROM quotations q
       JOIN clients cl ON cl.id = q.client_id
       LEFT JOIN client_contacts pc ON pc.client_id = cl.id AND pc.is_primary = 1
       WHERE q.id = ?`,
      [id]
    );

    if (!q) {
      return NextResponse.json({ success: false, error: 'Cotización no encontrada' }, { status: 404 });
    }

    // ── 2. Direct tests (with catalog data for PDF fields) ──────────────────
    const [directTests] = await pool.query(
      `SELECT
         qst.final_price,
         qst.discount_pct_snapshot,
         qs.id AS sample_id,
         tc.code                AS codigo_ensayo,
         tc.name                AS ensayo,
         COALESCE(tc.product_description, tc.name) AS tecnologia,
         COALESCE(tc.normative_document, '') AS metodo_ensayo,
         tc.is_accredited       AS acr,
         qst.test_id
       FROM quotation_sample_tests qst
       JOIN quotation_samples qs ON qs.id = qst.quotation_sample_id
       LEFT JOIN tests_catalog tc ON tc.id = qst.test_id
       WHERE qs.quotation_id = ?
       ORDER BY qs.created_at ASC, qst.test_name_snapshot ASC`,
      [id]
    );

    // ── 3. RETILAP tests (with retilap + catalog data for PDF fields) ────────
    const [retilapTests] = await pool.query(
      `SELECT
         qsrt.ensayo_retilap_snap AS ensayo,
         qsrt.numeral_snap        AS numeral,
         qsrt.internal_test_id,
         qs.id                    AS sample_id,
         rt.product_name          AS tecnologia,
         rt.codigo_lumi           AS codigo_ensayo,
         COALESCE(rt.norma_tecnica, '') AS metodo_ensayo,
         tc.is_accredited         AS acr,
         -- Price from the corresponding direct test in the same sample
         COALESCE(qst.final_price, 0) AS final_price
       FROM quotation_sample_retilap_tests qsrt
       JOIN quotation_samples qs ON qs.id = qsrt.quotation_sample_id
       LEFT JOIN retilap_tests rt ON rt.id = qsrt.retilap_test_id
       LEFT JOIN tests_catalog tc ON tc.id = qsrt.internal_test_id
       LEFT JOIN quotation_sample_tests qst
             ON qst.quotation_sample_id = qsrt.quotation_sample_id
            AND qst.test_id = qsrt.internal_test_id
       WHERE qs.quotation_id = ?
       ORDER BY qs.created_at ASC, qsrt.ensayo_retilap_snap ASC`,
      [id]
    );

    // ── 4. Build items array: one row per test (cantidad always 1) ───────────
    const items = [];

    for (const t of directTests) {
      items.push({
        tecnologia:    t.tecnologia || '',
        codigoEnsayo:  t.codigo_ensayo || '',
        ensayo:        t.ensayo || '',
        metodoEnsayo:  t.metodo_ensayo || '',
        acr:           Boolean(t.acr),
        cantidad:      1,
        valorUnitario: Number(t.final_price || 0),
      });
    }

    for (const rt of retilapTests) {
      items.push({
        tecnologia:    rt.tecnologia || '',
        codigoEnsayo:  rt.codigo_ensayo || '',
        ensayo:        rt.ensayo || '',
        metodoEnsayo:  rt.metodo_ensayo || '',
        acr:           Boolean(rt.acr),
        cantidad:      1,
        valorUnitario: Number(rt.final_price || 0),
      });
    }

    // ── 5. Split primary contact name into firstname / lastname ─────────────
    const fullName  = (q.primary_contact_name || '').trim();
    const spaceIdx  = fullName.indexOf(' ');
    const firstname = spaceIdx > -1 ? fullName.slice(0, spaceIdx) : fullName;
    const lastname  = spaceIdx > -1 ? fullName.slice(spaceIdx + 1) : '';

    // Short quotation reference (first 8 chars of UUID, no dashes)
    const cotNumber = id.replace(/-/g, '').slice(0, 8).toUpperCase();

    // ── 6. Build PDF payload ─────────────────────────────────────────────────
    const payload = {
      cotNumber,
      organizacion: q.company_name || '',
      firstname,
      lastname,
      email:        q.primary_contact_email || '',
      direccion:    q.address || '',
      telefono:     q.phone   || '',
      ciudad:       q.city    || '',
      moneda:       'COP',
      moneySymbol:  '$',
      descuento:    0,
      ivaRate:      0.19,
      acrInfo:      'ACR: Acreditado por ONAC según alcance del ensayo.',
      observaciones: q.notes || 'Ninguna.',
      items,
    };

    // ── 7. Call PDF server ────────────────────────────────────────────────────
    const pdfRes = await fetch(`${PDF_SERVER_URL}/pdf/cotizacion`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload),
    });

    if (!pdfRes.ok) {
      const errText = await pdfRes.text();
      console.error('PDF server error:', errText);
      return NextResponse.json(
        { success: false, error: `PDF server respondió ${pdfRes.status}` },
        { status: 502 }
      );
    }

    // ── 8. Stream PDF back to the browser ────────────────────────────────────
    const pdfBuffer = await pdfRes.arrayBuffer();
    const cotLabel  = `COT-${cotNumber}`;

    return new Response(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type':        'application/pdf',
        'Content-Disposition': `inline; filename="${cotLabel}.pdf"`,
      },
    });
  } catch (err) {
    console.error('Error in POST /api/quotations-admin/generate-pdf:', err);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
