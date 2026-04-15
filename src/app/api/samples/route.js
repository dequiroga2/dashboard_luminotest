import pool from '@/lib/db';
import { NextResponse } from 'next/server';
import { requireDashboardApiAuth } from '@/lib/dashboard-auth-api';

const IMAGE_KEYS = ['photo_face1_url', 'photo_face2_url', 'photo_label_url', 'photo_cert_label_url'];

const toDateSql = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
};

export async function GET(request) {
  const auth = await requireDashboardApiAuth('samples');
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const from = toDateSql(searchParams.get('from'));
    const to = toDateSql(searchParams.get('to'));
    const companyId = (searchParams.get('companyId') || '').trim();
    const limit = Math.min(400, Math.max(20, Number(searchParams.get('limit') || 120)));

    const where = [];
    const params = [];

    if (from) {
      where.push('DATE(s.created_at) >= ?');
      params.push(from);
    }

    if (to) {
      where.push('DATE(s.created_at) <= ?');
      params.push(to);
    }

    if (companyId) {
      where.push('pr.client_id = ?');
      params.push(companyId);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [rows] = await pool.query(
      `SELECT
         s.id,
         s.reference,
         s.brand,
         s.current_a,
         s.voltage_v,
         s.power_w,
         s.frequency_hz,
         s.extra_fields,
         s.photo_face1_url,
         s.photo_face2_url,
         s.photo_label_url,
         s.photo_cert_label_url,
         s.process_id,
         DATE_FORMAT(s.created_at, '%Y-%m-%dT%H:%i:%sZ') AS created_at,
         p.name AS product_name,
         COALESCE(NULLIF(TRIM(c.company_name), ''), c.name, NULLIF(TRIM(s.client_alias), ''), 'Sin empresa') AS company_name,
         pr.name AS process_name
       FROM samples s
       LEFT JOIN processes pr ON pr.id = s.process_id
       LEFT JOIN clients c ON c.id = pr.client_id
       LEFT JOIN products_catalog p ON p.id = s.product_id
       ${whereSql}
       ORDER BY s.created_at DESC
       LIMIT ?`,
      [...params, limit]
    );

    const [companies] = await pool.query(
      `SELECT DISTINCT
         c.id,
         COALESCE(NULLIF(TRIM(c.company_name), ''), c.name) AS company_name
       FROM samples s
       JOIN processes pr ON pr.id = s.process_id
       JOIN clients c ON c.id = pr.client_id
       ORDER BY company_name ASC`
    );

    const data = rows.map((row) => {
      const imageUrls = IMAGE_KEYS
        .filter((k) => row[k])
        .map((k) => ({ key: k, url: row[k] }));

      return {
        ...row,
        imageUrls,
      };
    });

    return NextResponse.json({
      success: true,
      data,
      filters: {
        companies,
      },
    });
  } catch (err) {
    console.error('GET /api/samples error:', err);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
