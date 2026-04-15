import pool from '@/lib/db';
import { NextResponse } from 'next/server';
import { requireDashboardApiAuth } from '@/lib/dashboard-auth-api';

async function tableExists(tableName) {
  const [[row]] = await pool.query(
    `SELECT COUNT(*) AS cnt
     FROM information_schema.tables
     WHERE table_schema = DATABASE() AND table_name = ?`,
    [tableName]
  );
  return Number(row?.cnt || 0) > 0;
}

export async function GET(request) {
  const auth = await requireDashboardApiAuth('insights');
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const days = Math.min(120, Math.max(7, Number(searchParams.get('days') || 30)));
    const companyId = (searchParams.get('companyId') || '').trim();
    const contactId = (searchParams.get('contactId') || '').trim();

    const [[quotationSummary]] = await pool.query(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS draft_count,
         SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) AS sent_count,
         SUM(CASE WHEN status = 'accepted' THEN 1 ELSE 0 END) AS accepted_count,
         SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected_count,
         COALESCE(SUM(total), 0) AS total_amount
       FROM quotations`
    );

    const [sentTrendRows] = await pool.query(
      `SELECT DATE(q.sent_at) AS day, COUNT(*) AS qty
       FROM quotations q
       WHERE q.status IN ('sent', 'accepted', 'rejected')
         AND q.sent_at IS NOT NULL
         AND q.sent_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
       GROUP BY DATE(q.sent_at)
       ORDER BY day ASC`,
      [days]
    );

    const [topCompanies] = await pool.query(
      `SELECT
         cl.id AS company_id,
         COALESCE(NULLIF(TRIM(cl.company_name), ''), cl.name) AS company_name,
         COUNT(*) AS quotations,
         COALESCE(SUM(q.total), 0) AS total_amount
       FROM quotations q
       JOIN clients cl ON cl.id = q.client_id
       WHERE q.sent_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
       GROUP BY cl.id, company_name
       ORDER BY quotations DESC, total_amount DESC
       LIMIT 10`,
      [days]
    );

    const [pendingSent] = await pool.query(
      `SELECT
         q.id,
         q.status,
         q.total,
         q.type,
         q.created_at,
         q.sent_at,
         cl.id AS client_id,
         COALESCE(NULLIF(TRIM(cl.company_name), ''), cl.name) AS company_name,
         cc.name AS contact_name,
         cc.email AS contact_email,
         COUNT(DISTINCT qs.id) AS sample_count
       FROM quotations q
       JOIN clients cl ON cl.id = q.client_id
       LEFT JOIN client_contacts cc ON cc.id = q.contact_id
       LEFT JOIN quotation_samples qs ON qs.quotation_id = q.id
       WHERE q.status = 'sent'
       GROUP BY q.id, q.status, q.total, q.type, q.created_at, q.sent_at,
                cl.id, company_name, cc.name, cc.email
       ORDER BY q.sent_at DESC
       LIMIT 20`
    );

    const [companies] = await pool.query(
      `SELECT
         c.id,
         COALESCE(NULLIF(TRIM(c.company_name), ''), c.name) AS company_name
       FROM clients c
       ORDER BY company_name ASC`
    );

    const [contacts] = await pool.query(
      `SELECT
         cc.id,
         cc.client_id,
         cc.name,
         cc.email,
         COALESCE(NULLIF(TRIM(c.company_name), ''), c.name) AS company_name
       FROM client_contacts cc
       JOIN clients c ON c.id = cc.client_id
       ORDER BY cc.name ASC`
    );

    let appOpenSeries = [];
    let appOpenByContact = [];
    let appOpenByPlatform = [];
    let appOpensSource = 'none';

    const openWhere = [];
    const openParams = [];

    if (companyId) {
      openWhere.push('cc.client_id = ?');
      openParams.push(companyId);
    }
    if (contactId) {
      openWhere.push('e.contact_id = ?');
      openParams.push(contactId);
    }

    if (await tableExists('client_app_open_events')) {
      appOpensSource = 'app_open_events';
      const whereSql = openWhere.length ? ` AND ${openWhere.join(' AND ')}` : '';

      const [seriesRows] = await pool.query(
        `SELECT DATE(e.opened_at) AS day, COUNT(*) AS qty
         FROM client_app_open_events e
         JOIN client_contacts cc ON cc.id = e.contact_id
         WHERE e.opened_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
         ${whereSql}
         GROUP BY DATE(e.opened_at)
         ORDER BY day ASC`,
        [days, ...openParams]
      );

      const [contactRows] = await pool.query(
        `SELECT
           e.contact_id,
           cc.name AS contact_name,
           cc.email AS contact_email,
           COALESCE(NULLIF(TRIM(c.company_name), ''), c.name) AS company_name,
           COUNT(*) AS open_count,
           MAX(e.opened_at) AS last_open_at
         FROM client_app_open_events e
         JOIN client_contacts cc ON cc.id = e.contact_id
         JOIN clients c ON c.id = cc.client_id
         WHERE e.opened_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
         ${whereSql}
         GROUP BY e.contact_id, cc.name, cc.email, company_name
         ORDER BY open_count DESC, last_open_at DESC
         LIMIT 20`,
        [days, ...openParams]
      );

      const [platformRows] = await pool.query(
        `SELECT
           COALESCE(NULLIF(TRIM(e.platform_name), ''), 'unknown') AS platform_name,
           COUNT(*) AS open_count
         FROM client_app_open_events e
         JOIN client_contacts cc ON cc.id = e.contact_id
         WHERE e.opened_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
         ${whereSql}
         GROUP BY platform_name
         ORDER BY open_count DESC`,
        [days, ...openParams]
      );

      appOpenSeries = seriesRows;
      appOpenByContact = contactRows;
      appOpenByPlatform = platformRows;
    } else if (await tableExists('client_app_login_events')) {
      appOpensSource = 'login_fallback';
      const whereSql = openWhere.length ? ` AND ${openWhere.join(' AND ')}` : '';

      const [seriesRows] = await pool.query(
        `SELECT DATE(e.logged_in_at) AS day, COUNT(*) AS qty
         FROM client_app_login_events e
         JOIN client_contacts cc ON cc.id = e.contact_id
         WHERE e.logged_in_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
         ${whereSql}
         GROUP BY DATE(e.logged_in_at)
         ORDER BY day ASC`,
        [days, ...openParams]
      );

      const [contactRows] = await pool.query(
        `SELECT
           e.contact_id,
           cc.name AS contact_name,
           cc.email AS contact_email,
           COALESCE(NULLIF(TRIM(c.company_name), ''), c.name) AS company_name,
           COUNT(*) AS open_count,
           MAX(e.logged_in_at) AS last_open_at
         FROM client_app_login_events e
         JOIN client_contacts cc ON cc.id = e.contact_id
         JOIN clients c ON c.id = cc.client_id
         WHERE e.logged_in_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
         ${whereSql}
         GROUP BY e.contact_id, cc.name, cc.email, company_name
         ORDER BY open_count DESC, last_open_at DESC
         LIMIT 20`,
        [days, ...openParams]
      );

      appOpenSeries = seriesRows;
      appOpenByContact = contactRows;
    }

    return NextResponse.json({
      success: true,
      data: {
        days,
        quotationSummary,
        sentTrend: sentTrendRows,
        topCompanies,
        pendingSent,
        filters: {
          companies,
          contacts,
        },
        appOpens: {
          enabled: appOpenSeries.length > 0 || appOpenByContact.length > 0,
          source: appOpensSource,
          series: appOpenSeries,
          byContact: appOpenByContact,
          byPlatform: appOpenByPlatform,
        },
      },
    });
  } catch (err) {
    console.error('GET /api/insights error:', err);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
