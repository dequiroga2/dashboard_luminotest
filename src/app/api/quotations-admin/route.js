import pool from '@/lib/db';
import { NextResponse } from 'next/server';
import { requireDashboardApiAuth } from '@/lib/dashboard-auth-api';

const VALID_STATUSES = ['draft', 'sent', 'accepted', 'rejected'];

export async function GET(request) {
  const auth = await requireDashboardApiAuth('quotations');
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const id      = searchParams.get('id');
    const company = (searchParams.get('company') || '').trim();
    const status  = (searchParams.get('status')  || '').trim();

    // ── Full quotation detail ──────────────────────────────────────────────
    if (id) {
      const [[q]] = await pool.query(
        `SELECT q.id, q.type, q.status, q.total, q.notes, q.pdf_url,
                q.created_at, q.sent_at,
                cl.id AS client_id,
                COALESCE(NULLIF(TRIM(cl.company_name), ''), cl.name) AS company_name,
                cl.nit,
                cc.name  AS contact_name,
                cc.email AS contact_email
         FROM quotations q
         JOIN clients cl ON cl.id = q.client_id
         LEFT JOIN client_contacts cc ON cc.id = q.contact_id
         WHERE q.id = ?`,
        [id]
      );

      if (!q) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });

      const [samples] = await pool.query(
        `SELECT qs.id, qs.sample_id, qs.process_id,
                pr.name AS process_name,
                qs.custom_name, qs.custom_reference,
                qs.status, qs.subtotal, qs.created_at
         FROM quotation_samples qs
         LEFT JOIN processes pr ON pr.id = qs.process_id
         WHERE qs.quotation_id = ?
         ORDER BY qs.created_at ASC`,
        [id]
      );

      for (const s of samples) {
        const [tests] = await pool.query(
          `SELECT qst.id, qst.test_id, qst.test_name_snapshot,
                  qst.base_price_snapshot, qst.discount_pct_snapshot, qst.final_price
           FROM quotation_sample_tests qst
           WHERE qst.quotation_sample_id = ?
           ORDER BY qst.test_name_snapshot ASC`,
          [s.id]
        );
        const [retilapTests] = await pool.query(
          `SELECT id, retilap_test_id, ensayo_retilap_snap,
                  numeral_snap, internal_test_id, nombre_lumi_snap
           FROM quotation_sample_retilap_tests
           WHERE quotation_sample_id = ?
           ORDER BY ensayo_retilap_snap ASC`,
          [s.id]
        );
        s.tests        = tests;
        s.retilap_tests = retilapTests;
      }

      q.samples = samples;
      return NextResponse.json({ success: true, data: q });
    }

    // ── List view ──────────────────────────────────────────────────────────
    const where  = ['1=1'];
    const params = [];

    if (company) {
      where.push("COALESCE(NULLIF(TRIM(cl.company_name), ''), cl.name) LIKE ?");
      params.push(`%${company}%`);
    }
    if (status && VALID_STATUSES.includes(status)) {
      where.push('q.status = ?');
      params.push(status);
    }

    const [rows] = await pool.query(
      `SELECT q.id, q.type, q.status, q.total, q.notes,
              q.created_at, q.sent_at,
              cl.id AS client_id,
              COALESCE(NULLIF(TRIM(cl.company_name), ''), cl.name) AS company_name,
              cl.nit,
              cc.name AS contact_name,
              COUNT(DISTINCT qs.id) AS sample_count
       FROM quotations q
       JOIN clients cl ON cl.id = q.client_id
       LEFT JOIN client_contacts cc ON cc.id = q.contact_id
       LEFT JOIN quotation_samples qs ON qs.quotation_id = q.id
       WHERE ${where.join(' AND ')}
       GROUP BY q.id, q.type, q.status, q.total, q.notes,
                q.created_at, q.sent_at, cl.id, company_name, cl.nit, cc.name
       ORDER BY q.created_at DESC`,
      params
    );

    const [companies] = await pool.query(
      `SELECT DISTINCT COALESCE(NULLIF(TRIM(cl.company_name), ''), cl.name) AS company_name
       FROM quotations q
       JOIN clients cl ON cl.id = q.client_id
       ORDER BY company_name ASC`
    );

    return NextResponse.json({
      success:   true,
      data:      rows,
      companies: companies.map((c) => c.company_name).filter(Boolean),
    });
  } catch (err) {
    console.error('Error in GET /api/quotations-admin:', err);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function PATCH(request) {
  const auth = await requireDashboardApiAuth('quotations');
  if (!auth.ok) return auth.response;

  try {
    const { id, status } = await request.json();

    if (!id) {
      return NextResponse.json({ success: false, error: 'id es obligatorio' }, { status: 400 });
    }
    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json({ success: false, error: 'Estado inválido' }, { status: 400 });
    }

    // Stamp sent_at the first time the quotation is marked as sent
    const sentClause = status === 'sent' ? ', sent_at = COALESCE(sent_at, NOW())' : '';
    await pool.query(
      `UPDATE quotations SET status = ?${sentClause} WHERE id = ?`,
      [status, id]
    );

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Error in PATCH /api/quotations-admin:', err);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
