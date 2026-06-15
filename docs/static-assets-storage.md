# Static Assets And User Uploads

Muc tieu: tach ro asset nao duoc dong goi theo frontend/backend, asset nao la du lieu nguoi dung phai dua ra object storage.

## 1. Asset dang co trong repo

Nhung file trong `frontend/public/` hien la asset ung dung:

- Buddy images.
- Live2D/VRM models.
- Backgrounds.
- Animations.

Nhom nay co the build va deploy cung frontend/Vercel vi chung la asset cua san pham, khong phai file upload cua user.

## 2. Khong luu upload trong container

Neu them cac tinh nang sau, khong luu file vao container backend hoac filesystem VPS:

- Avatar nguoi dung upload.
- File bai hoc/tai lieu.
- Audio/video nguoi dung.
- Anh reward/custom buddy do user tao.

Ly do:

- Container co the bi xoa khi deploy lai.
- VPS hong se mat file neu khong backup rieng.
- Scale nhieu container se khong thay chung filesystem.

## 3. Huong khuyen nghi

Dung mot trong hai dich vu:

- Supabase Storage neu muon gan chat voi Supabase auth/database.
- Cloudflare R2 neu muon object storage rieng, re va gan voi Cloudflare.

Thong tin file nen luu trong database:

```text
owner_user_id
bucket
object_key
public_url hoac signed_url policy
content_type
size_bytes
created_at
```

## 4. Backend contract de them sau

Khi can upload that, nen them API theo huong:

```text
POST /uploads/sign
GET /uploads/{id}
DELETE /uploads/{id}
```

Backend khong nhan file lon neu khong can. Tot hon la backend tao signed upload URL, frontend upload truc tiep len Supabase Storage/R2.

## 5. Bao mat

- Kiem tra content type va kich thuoc file.
- Tao object key khong do user tu dat truc tiep.
- Dung signed URL cho file rieng tu.
- Chi public nhung asset that su can public.
- Quet/xu ly file neu sau nay cho upload tai lieu tu do.
