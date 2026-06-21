alter table if exists study_reminders
add column if not exists language text not null default 'vi';

update study_reminders
set language = 'vi'
where language is null or btrim(language) = '';
