-- Vacía artículos e historial (eventos de karma) para dejar la app en blanco.
-- Se ejecuta una sola vez al desplegar; deja users (caché de directorio) intacta.
delete from karma_events;
delete from item_reports;
delete from item_views;
delete from item_favorites;
delete from item_photos;
delete from items;
