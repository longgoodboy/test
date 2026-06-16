# Database Backup Runbook

Muc tieu: backup Supabase PostgreSQL dinh ky de giam rui ro mat du lieu ngoai y muon.

## 1. GitHub Workflow

Workflow backup nam tai:

```text
.github/workflows/database-backup.yml
```

Mac dinh workflow chay hang ngay luc `18:00 UTC`, tuong duong khoang `01:00` gio Viet Nam ngay hom sau.

Co the chay thu cong bang `workflow_dispatch` cho `development` hoac `production`.

De tiet kiem thoi gian, scheduled backup mac dinh dung GitHub Environment `production`.
Neu `production` co required reviewers, scheduled backup co the can approval. Co the toi uu lai sau bang repo-level secrets hoac environment backup rieng.

Neu repo nam trong GitHub Organization:

- Uu tien luu backup secrets trong repository Environment secrets cua repo nay.
- Chi dung Organization secrets khi da gioi han selected repositories va team chap nhan chia se secret giua nhieu repo.
- Neu `production` co required reviewers bang GitHub Team, scheduled backup co the cho approval tuy theo policy hien tai.
- R2/S3 bucket nen thuoc tai khoan/team duoc quan ly boi Organization, khong phu thuoc tai khoan ca nhan.

## 2. Required Secret

Dat secret nay trong GitHub Environment can backup:

```text
SUPABASE_DB_URL
```

Nen dung connection string co quyen dump du lieu can thiet. Neu Supabase yeu cau SSL, connection string nen co cau hinh SSL theo khuyen nghi cua Supabase.

Voi scheduled production backup, dat `SUPABASE_DB_URL` trong `production`.

## 3. Optional S3/R2 Upload

Artifact cua GitHub Actions chi nen xem la ban luu ngan han. De backup an toan hon, dat them cac secret sau:

```text
BACKUP_S3_ENDPOINT_URL
BACKUP_S3_BUCKET
BACKUP_S3_ACCESS_KEY_ID
BACKUP_S3_SECRET_ACCESS_KEY
```

Dat variable:

```text
BACKUP_S3_REGION=auto
BACKUP_PREFIX=study-learn/postgres
```

Cloudflare R2 co the dung endpoint dang:

```text
https://<account-id>.r2.cloudflarestorage.com
```

Neu dung R2/S3, dat cac secret nay trong `production`:

```text
BACKUP_S3_ENDPOINT_URL
BACKUP_S3_BUCKET
BACKUP_S3_ACCESS_KEY_ID
BACKUP_S3_SECRET_ACCESS_KEY
```

Chay backup manual:

```text
GitHub Actions -> Database Backup -> Run workflow -> environment: production
```

## 4. Restore Test

It nhat moi thang nen test restore vao database staging hoac database tam.

Vi du voi file `.dump.gz`:

```bash
gunzip study-learn-production-YYYYMMDDTHHMMSSZ.dump.gz
pg_restore --clean --if-exists --no-owner --no-acl --dbname "$STAGING_DATABASE_URL" study-learn-production-YYYYMMDDTHHMMSSZ.dump
python -m backend.database.verify_schema
```

Hoac dung script template:

```bash
scripts/test_restore_postgres.sh study-learn-production-YYYYMMDDTHHMMSSZ.dump.gz "$STAGING_DATABASE_URL"
```

Khong restore truc tiep len production neu chua co ke hoach downtime va rollback.

## 5. Retention

Khuyen nghi toi thieu:

- Giu backup hang ngay trong 7 ngay.
- Giu backup hang tuan trong 4 tuan.
- Giu backup truoc moi lan migration lon.

Neu dung Cloudflare R2/S3, nen cau hinh lifecycle rule tren bucket de tu dong xoa backup cu.
