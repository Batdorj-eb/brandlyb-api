UPDATE brands
SET featured_week = to_char(to_date(featured_week, 'IYYY-"W"IW'), 'YYYY-MM-DD')
WHERE featured_week ~ '^\d{4}-W\d{2}$';
