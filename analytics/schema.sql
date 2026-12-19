-- Jelvinth Digital Studio — First-Party Cookieless Analytics Schema
-- Run this SQL once in your Supabase SQL Editor (Project -> SQL Editor -> New query).

create table if not exists public.analytics_pageviews (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  path text not null,
  referrer text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  device_type text not null default 'desktop',
  browser text not null default 'Unknown',
  os text not null default 'Unknown',
  country text,
  city text,
  visitor_hash text not null
);

-- Indexes for fast time-range & breakdown aggregations
create index if not exists idx_analytics_pageviews_created_at
  on public.analytics_pageviews (created_at desc);

create index if not exists idx_analytics_pageviews_path
  on public.analytics_pageviews (path);

create index if not exists idx_analytics_pageviews_visitor_hash
  on public.analytics_pageviews (visitor_hash);

-- Lock down table: no public anon/authenticated access; only server-side service_role key
alter table public.analytics_pageviews enable row level security;

revoke all on table public.analytics_pageviews from anon, authenticated;

-- Server-side aggregation RPC used by GET /api/analytics/stats
create or replace function public.get_analytics_summary(
  p_start timestamptz,
  p_end timestamptz,
  p_prev_start timestamptz default null,
  p_prev_end timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_views bigint := 0;
  v_uniques bigint := 0;
  v_prev_views bigint := 0;
  v_prev_uniques bigint := 0;
  v_today_views bigint := 0;
  v_series jsonb := '[]'::jsonb;
  v_pages jsonb := '[]'::jsonb;
  v_referrers jsonb := '[]'::jsonb;
  v_campaigns jsonb := '[]'::jsonb;
  v_devices jsonb := '[]'::jsonb;
  v_browsers jsonb := '[]'::jsonb;
  v_os jsonb := '[]'::jsonb;
  v_countries jsonb := '[]'::jsonb;
  v_cities jsonb := '[]'::jsonb;
  v_top_source text := 'Direct';
begin
  select count(*), count(distinct visitor_hash)
    into v_views, v_uniques
  from public.analytics_pageviews
  where created_at >= p_start and created_at <= p_end;

  if p_prev_start is not null and p_prev_end is not null then
    select count(*), count(distinct visitor_hash)
      into v_prev_views, v_prev_uniques
    from public.analytics_pageviews
    where created_at >= p_prev_start and created_at < p_prev_end;
  end if;

  select count(*)
    into v_today_views
  from public.analytics_pageviews
  where created_at >= date_trunc('day', now() at time zone 'UTC') at time zone 'UTC';

  select coalesce(jsonb_agg(row_to_json(t) order by t.day), '[]'::jsonb)
    into v_series
  from (
    select
      to_char(date_trunc('day', created_at at time zone 'UTC'), 'YYYY-MM-DD') as day,
      count(*)::bigint as views,
      count(distinct visitor_hash)::bigint as uniques
    from public.analytics_pageviews
    where created_at >= p_start and created_at <= p_end
    group by 1
  ) t;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
    into v_pages
  from (
    select
      path as label,
      count(*)::bigint as views,
      count(distinct visitor_hash)::bigint as uniques
    from public.analytics_pageviews
    where created_at >= p_start and created_at <= p_end
    group by path
    order by views desc
    limit 12
  ) t;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
    into v_referrers
  from (
    select
      coalesce(nullif(referrer, ''), 'Direct') as label,
      count(*)::bigint as views,
      count(distinct visitor_hash)::bigint as uniques
    from public.analytics_pageviews
    where created_at >= p_start and created_at <= p_end
    group by 1
    order by views desc
    limit 12
  ) t;

  select coalesce(
    (select coalesce(nullif(referrer, ''), 'Direct')
     from public.analytics_pageviews
     where created_at >= p_start and created_at <= p_end
     group by 1
     order by count(*) desc
     limit 1),
    'Direct'
  ) into v_top_source;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
    into v_campaigns
  from (
    select
      concat_ws(' / ',
        coalesce(nullif(utm_source, ''), '(none)'),
        coalesce(nullif(utm_medium, ''), '(none)'),
        coalesce(nullif(utm_campaign, ''), '(none)')
      ) as label,
      count(*)::bigint as views,
      count(distinct visitor_hash)::bigint as uniques
    from public.analytics_pageviews
    where created_at >= p_start and created_at <= p_end
      and (utm_source is not null or utm_medium is not null or utm_campaign is not null)
    group by 1
    order by views desc
    limit 10
  ) t;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
    into v_devices
  from (
    select device_type as label, count(*)::bigint as views
    from public.analytics_pageviews
    where created_at >= p_start and created_at <= p_end
    group by device_type
    order by views desc
  ) t;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
    into v_browsers
  from (
    select browser as label, count(*)::bigint as views
    from public.analytics_pageviews
    where created_at >= p_start and created_at <= p_end
    group by browser
    order by views desc
    limit 8
  ) t;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
    into v_os
  from (
    select os as label, count(*)::bigint as views
    from public.analytics_pageviews
    where created_at >= p_start and created_at <= p_end
    group by os
    order by views desc
    limit 8
  ) t;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
    into v_countries
  from (
    select coalesce(nullif(country, ''), 'Unknown') as label, count(*)::bigint as views
    from public.analytics_pageviews
    where created_at >= p_start and created_at <= p_end
    group by 1
    order by views desc
    limit 12
  ) t;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
    into v_cities
  from (
    select
      case
        when nullif(city, '') is not null and nullif(country, '') is not null then city || ', ' || country
        when nullif(city, '') is not null then city
        when nullif(country, '') is not null then country
        else 'Unknown'
      end as label,
      count(*)::bigint as views
    from public.analytics_pageviews
    where created_at >= p_start and created_at <= p_end
    group by 1
    order by views desc
    limit 12
  ) t;

  return jsonb_build_object(
    'totals', jsonb_build_object(
      'views', v_views,
      'uniques', v_uniques,
      'prev_views', v_prev_views,
      'prev_uniques', v_prev_uniques,
      'today_views', v_today_views,
      'top_source', v_top_source
    ),
    'series', v_series,
    'pages', v_pages,
    'referrers', v_referrers,
    'campaigns', v_campaigns,
    'devices', v_devices,
    'browsers', v_browsers,
    'os', v_os,
    'countries', v_countries,
    'cities', v_cities
  );
end;
$$;

revoke all on function public.get_analytics_summary(timestamptz, timestamptz, timestamptz, timestamptz) from public;
revoke all on function public.get_analytics_summary(timestamptz, timestamptz, timestamptz, timestamptz) from anon, authenticated;
grant execute on function public.get_analytics_summary(timestamptz, timestamptz, timestamptz, timestamptz) to service_role;
