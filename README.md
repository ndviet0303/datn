# Chợ Dư

Đồ án tốt nghiệp: hệ thống web cho cửa hàng ăn uống nhỏ quanh trường đại học, gồm ba mô-đun:

- **Quản lý kho theo lô** — ghi lại mỗi mẻ làm lúc nào, hạn dùng khi nào, còn bao nhiêu.
- **Chợ dư cuối ngày** — bán nốt phần hàng còn lại cho sinh viên với giá giảm dần theo giờ.
- **Dự đoán nhu cầu** — gợi ý lượng nên làm cho ngày hôm sau.

Đề cương chi tiết: [docs/de-cuong.md](docs/de-cuong.md).

## Thiết kế (demo)

- **Design system "Chợ thực phẩm dư"** — token màu sáng/tối, token chuyển động (`duration`, `easing`), 35 component và 30 icon, kèm các component trạng thái tải (Skeleton, Spinner, ProgressBar, Toast): https://claude.ai/artifact/TKy478im5dDpRJ41C4AgDe
- **Canvas mockup "Chợ Dư"** — 50 artboard: giao diện người mua (điện thoại và web), chủ quán và quản trị, cùng các màn trạng thái (trống, lỗi, đang tải): https://claude.ai/artifact/XBC8BhKCBxAB5z8SFDwQXG

> Hai link trên là artifact riêng tư trên claude.ai; người ngoài cần được chia sẻ quyền truy cập mới mở được.

> **Trạng thái:** đang ở giai đoạn đầu. Backend mới có khung kiến trúc và endpoint `/api/version`; frontend mới có trang kiểm tra kết nối API. Các mô-đun nghiệp vụ được đặc tả trong [openspec/](openspec/) và sẽ triển khai dần.

## Cấu trúc thư mục

| Thư mục | Nội dung |
|---|---|
| [be/](be/) | API backend viết bằng Rust, dựa trên framework `laravel-rust` |
| [fe/](fe/) | Frontend Nuxt 4 + Vue 3, gọi API backend |
| [docs/](docs/) | Đề cương đồ án |
| [openspec/](openspec/) | Đặc tả thay đổi theo quy trình OpenSpec (đề xuất, thiết kế, spec, công việc) |
| [.github/workflows/](.github/workflows/) | CI: kiểm tra định dạng, clippy và test backend với PostgreSQL |

## Yêu cầu môi trường

- **Rust** — toolchain đủ mới để build crate edition 2024 (xem `rust-version` trong [be/Cargo.toml](be/Cargo.toml)).
- **Node.js** — `^22.18.0`, `^24.11.0` hoặc `>=26.0.0` (xem `engines` trong [be/package.json](be/package.json)).
- **PostgreSQL 18** — CI chạy trên `postgres:18-alpine`.
- **Redis** — dùng cho cache và queue khi `.env` cấu hình như vậy.
- **Laravel CLI** (tùy chọn) — lệnh `laravel dev` và `laravel migrate`. Nếu chưa cài, dùng `cargo run -- <lệnh>`.

## Chạy backend

```powershell
cd be
Copy-Item .env.example .env   # rồi chỉnh DATABASE_URL, REDIS_URL, ... cho máy của bạn
cargo test
laravel dev                   # server (cổng 8000) + queue worker
```

Kiểm tra API đang chạy:

```powershell
curl http://127.0.0.1:8000/api/version
```

Mọi route nằm dưới `/api`, khai báo trong [be/src/routes/api.rs](be/src/routes/api.rs).

## Chạy frontend

```powershell
cd fe
Copy-Item .env.example .env   # NUXT_PUBLIC_API_BASE mặc định trỏ tới http://127.0.0.1:8000/api
npm install
npm run dev                   # http://localhost:3000
```

Trang chủ gọi `/version` và hiển thị "API đã kết nối" khi backend đang chạy.

## Cấu hình và bí mật

- File `.env` chứa cấu hình cục bộ và bí mật, **không được commit**. `be/.gitignore` và `fe/.gitignore` đã ignore `.env`.
- Chỉ commit file mẫu `.env.example`. Khi thêm biến mới, cập nhật cả file mẫu.

## Kiến trúc backend

Backend được tổ chức theo Clean/Hexagonal architecture trong một crate `app`:

- `src/domain/` — quy tắc nghiệp vụ thuần, không phụ thuộc framework.
- `src/application/` — use case và các port (interface) mà tầng hạ tầng phải thực hiện.
- `src/infrastructure/` — adapter: cơ sở dữ liệu, mã hóa, lưu trữ file.
- `src/http/`, `src/routes/` — lớp giao tiếp HTTP. `src/app.rs` là nơi lắp ráp ứng dụng.

Quy tắc phụ thuộc giữa các tầng được đặc tả trong openspec và sẽ được kiểm tra bằng test kiến trúc. Quy ước chi tiết xem [be/AGENTS.md](be/AGENTS.md).

## Đặc tả (OpenSpec)

Mỗi tính năng lớn được đặc tả trước khi triển khai, trong [openspec/changes/](openspec/changes/). Thay đổi đầu tiên là [add-clean-arch-backend-foundation](openspec/changes/add-clean-arch-backend-foundation/): khung kiến trúc cùng hai ngữ cảnh mẫu `identity` (đăng ký, đăng nhập, vai trò) và `shop` (hồ sơ quán, chứng nhận an toàn thực phẩm, duyệt).

## Giấy phép

Chưa xác nhận giấy phép của dự án. Thư mục `be/` có kèm [be/LICENSE.md](be/LICENSE.md) từ framework gốc; cần xác nhận lại trước khi công bố chính thức.
