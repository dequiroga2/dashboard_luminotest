import pool from '@/lib/db';
import { NextResponse } from 'next/server';
import { requireDashboardApiAuth } from '@/lib/dashboard-auth-api';

function toBogotaIso(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const formatter = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const tokens = {};
  for (const part of parts) {
    if (part.type !== 'literal') tokens[part.type] = part.value;
  }

  return `${tokens.year}-${tokens.month}-${tokens.day}T${tokens.hour}:${tokens.minute}:${tokens.second}-05:00`;
}

function getBogotaParts(date) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const [year, month, day] = formatter.format(date).split('-').map(Number);
  return { year, month, day };
}

function toUtcFromBogotaMidnight(year, month, day) {
  return new Date(Date.UTC(year, month - 1, day, 5, 0, 0));
}

function plusDays(date, days) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

function getPeriodRange(period) {
  const now = new Date();
  const { year, month, day } = getBogotaParts(now);
  const todayStart = toUtcFromBogotaMidnight(year, month, day);
  const tomorrowStart = plusDays(todayStart, 1);

  if (period === 'today') {
    return { fromUtc: todayStart, toUtcExclusive: tomorrowStart };
  }

  if (period === 'yesterday') {
    const yesterdayStart = plusDays(todayStart, -1);
    return { fromUtc: yesterdayStart, toUtcExclusive: todayStart };
  }

  if (period === 'last7') {
    return { fromUtc: plusDays(todayStart, -6), toUtcExclusive: tomorrowStart };
  }

  if (period === 'last30') {
    return { fromUtc: plusDays(todayStart, -29), toUtcExclusive: tomorrowStart };
  }

  if (period === 'month') {
    const monthStart = toUtcFromBogotaMidnight(year, month, 1);
    return { fromUtc: monthStart, toUtcExclusive: tomorrowStart };
  }

  return null;
}

async function fetchReceptionDetail(conn, receptionId) {
  const [[batch]] = await conn.query(
    `SELECT b.id, b.client_id, b.received_by, b.received_at, b.notes, b.created_at,
            b.carrier, b.document_number, b.file_number,
            c.id AS company_id,
            COALESCE(NULLIF(TRIM(c.company_name), ''), c.name) AS company_name,
            c.nit
     FROM sample_batches b
     LEFT JOIN clients c ON c.id = b.client_id
     WHERE b.id = ?`,
    [receptionId]
  );

  if (!batch) return null;

  const [samples] = await conn.query(
    `SELECT s.id, s.batch_id, s.reference, s.brand, s.current_a, s.voltage_v, s.power_w,
            s.frequency_hz, s.created_at, s.photo_face1_url, s.photo_face2_url,
            s.photo_label_url, s.photo_cert_label_url,
            p.name AS product_name,
            pr.name AS process_name
     FROM samples s
     LEFT JOIN products_catalog p ON p.id = s.product_id
     LEFT JOIN processes pr ON pr.id = s.process_id
     WHERE s.batch_id = ?
     ORDER BY s.created_at ASC`,
    [receptionId]
  );

  const sampleIds = samples.map((sample) => sample.id);
  let observations = [];

  if (sampleIds.length > 0) {
    [observations] = await conn.query(
      `SELECT id, sample_id, photo_url, comment, created_at
       FROM sample_observations
       WHERE sample_id IN (?)
       ORDER BY created_at ASC`,
      [sampleIds]
    );
  }

  const [quotationLinks] = sampleIds.length > 0
    ? await conn.query(
      `SELECT qs.sample_id, qs.id AS quotation_sample_id, qs.quotation_id,
              q.status AS quotation_status, q.type AS quotation_type
       FROM quotation_samples qs
       JOIN quotations q ON q.id = qs.quotation_id
       WHERE qs.sample_id IN (?)`,
      [sampleIds]
    )
    : [[]];

  const obsBySample = new Map();
  for (const observation of observations) {
    const list = obsBySample.get(observation.sample_id) || [];
    list.push({
      ...observation,
      created_at_bogota: toBogotaIso(observation.created_at),
    });
    obsBySample.set(observation.sample_id, list);
  }

  const linksBySample = new Map();
  for (const row of quotationLinks) {
    const list = linksBySample.get(row.sample_id) || [];
    list.push(row);
    linksBySample.set(row.sample_id, list);
  }

  const samplesOut = samples.map((sample) => ({
    ...sample,
    created_at_bogota: toBogotaIso(sample.created_at),
    observations: obsBySample.get(sample.id) || [],
    quotation_links: linksBySample.get(sample.id) || [],
  }));

  return {
    id: batch.id,
    client_id: batch.client_id,
    received_by: batch.received_by,
    received_at: batch.received_at,
    received_at_bogota: toBogotaIso(batch.received_at),
    notes: batch.notes,
    created_at: batch.created_at,
    created_at_bogota: toBogotaIso(batch.created_at),
    carrier: batch.carrier,
    document_number: batch.document_number,
    file_number: batch.file_number,
    company: {
      id: batch.company_id,
      name: batch.company_name,
      nit: batch.nit,
    },
    sample_count: samplesOut.length,
    samples: samplesOut,
  };
}

export async function GET(request) {
  const auth = await requireDashboardApiAuth('receptions');
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const id = (searchParams.get('id') || '').trim();

    if (id) {
      const detail = await fetchReceptionDetail(pool, id);
      if (!detail) {
        return NextResponse.json({ success: false, error: 'Recepción no encontrada' }, { status: 404 });
      }
      return NextResponse.json({ success: true, data: detail });
    }

    const period = (searchParams.get('period') || 'today').trim();
    const companyId = (searchParams.get('companyId') || '').trim();
    const q = (searchParams.get('q') || '').trim();
    const limit = Math.min(300, Math.max(20, Number(searchParams.get('limit') || 120)));

    const where = [];
    const params = [];

    const range = getPeriodRange(period);
    if (range) {
      where.push('b.received_at >= ?');
      params.push(range.fromUtc.toISOString().slice(0, 19).replace('T', ' '));
      where.push('b.received_at < ?');
      params.push(range.toUtcExclusive.toISOString().slice(0, 19).replace('T', ' '));
    }

    if (companyId) {
      where.push('b.client_id = ?');
      params.push(companyId);
    }

    if (q) {
      where.push(`(
        COALESCE(NULLIF(TRIM(c.company_name), ''), c.name) LIKE ?
        OR b.received_by LIKE ?
        OR b.document_number LIKE ?
        OR b.file_number LIKE ?
      )`);
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [rows] = await pool.query(
      `SELECT b.id, b.client_id, b.received_by, b.received_at, b.notes, b.created_at,
              b.carrier, b.document_number, b.file_number,
              COALESCE(NULLIF(TRIM(c.company_name), ''), c.name) AS company_name,
              c.nit,
              COUNT(s.id) AS sample_count,
              SUM(CASE WHEN qs.id IS NOT NULL THEN 1 ELSE 0 END) AS linked_to_quotation_count
       FROM sample_batches b
       LEFT JOIN clients c ON c.id = b.client_id
       LEFT JOIN samples s ON s.batch_id = b.id
       LEFT JOIN quotation_samples qs ON qs.sample_id = s.id
       ${whereSql}
       GROUP BY b.id, b.client_id, b.received_by, b.received_at, b.notes, b.created_at,
                b.carrier, b.document_number, b.file_number, company_name, c.nit
       ORDER BY b.received_at DESC
       LIMIT ?`,
      [...params, limit]
    );

    const [companies] = await pool.query(
      `SELECT id, COALESCE(NULLIF(TRIM(company_name), ''), name) AS company_name
       FROM clients
       ORDER BY company_name ASC`
    );

    const data = rows.map((row) => ({
      ...row,
      sample_count: Number(row.sample_count || 0),
      linked_to_quotation_count: Number(row.linked_to_quotation_count || 0),
      received_at_bogota: toBogotaIso(row.received_at),
      created_at_bogota: toBogotaIso(row.created_at),
    }));

    return NextResponse.json({
      success: true,
      data,
      filters: {
        period,
        companies,
      },
    });
  } catch (error) {
    console.error('GET /api/receptions error:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function DELETE(request) {
  const auth = await requireDashboardApiAuth('receptions');
  if (!auth.ok) return auth.response;

  const conn = await pool.getConnection();
  try {
    const { searchParams } = new URL(request.url);
    const id = (searchParams.get('id') || '').trim();

    if (!id) {
      return NextResponse.json({ success: false, error: 'id es obligatorio' }, { status: 400 });
    }

    await conn.beginTransaction();

    const [[batch]] = await conn.query('SELECT id FROM sample_batches WHERE id = ?', [id]);
    if (!batch) {
      await conn.rollback();
      conn.release();
      return NextResponse.json({ success: false, error: 'Recepción no encontrada' }, { status: 404 });
    }

    const [sampleRows] = await conn.query('SELECT id FROM samples WHERE batch_id = ?', [id]);
    const sampleIds = sampleRows.map((row) => row.id);

    if (sampleIds.length > 0) {
      await conn.query('UPDATE quotation_samples SET sample_id = NULL WHERE sample_id IN (?)', [sampleIds]);
      await conn.query('DELETE FROM sample_observations WHERE sample_id IN (?)', [sampleIds]);
      await conn.query('DELETE FROM samples WHERE id IN (?)', [sampleIds]);
    }

    await conn.query('DELETE FROM sample_batches WHERE id = ?', [id]);

    await conn.commit();
    conn.release();

    return NextResponse.json({
      success: true,
      data: {
        deleted_batch_id: id,
        deleted_samples: sampleIds.length,
      },
    });
  } catch (error) {
    await conn.rollback();
    conn.release();
    console.error('DELETE /api/receptions error:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
