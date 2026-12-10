-- Insightist portfolio intro: "กว่า 23 งาน" -> "50 กว่างาน"
-- (the live page reads this column, not the fallback in src/lib/insightist.ts)
update public.portfolio_collections
set intro = replace(intro, 'ชั้นนำของไทยกว่า 23 งาน', 'ชั้นนำของไทย 50 กว่างาน'),
    updated_at = now()
where slug = 'insightist'
  and intro like '%กว่า 23 งาน%';
