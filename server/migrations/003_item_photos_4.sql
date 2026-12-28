-- Hasta 4 fotos por material.
alter table item_photos drop constraint if exists item_photos_position_check;
alter table item_photos
  add constraint item_photos_position_check check (position between 1 and 4);
