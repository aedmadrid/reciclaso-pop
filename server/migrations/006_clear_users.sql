-- Limpia usuarios en caché que no tengan ítems referenciados.
delete from users u
where not exists (
  select 1 from items i where i.author_sub = u.sub or i.receiver_sub = u.sub
);
