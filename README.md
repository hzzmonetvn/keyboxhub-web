# Keybox Hub

Kho keybox với kiểm tra chuỗi chứng chỉ, ưu tiên RKP, sửa XML và giao diện responsive.

## Preview

Ảnh chụp giao diện với dữ liệu minh họa, không chứa thông tin đăng nhập hoặc keybox thật.

### Desktop — giao diện tối
![Trang chủ Keybox Hub trên desktop ở chế độ tối](docs/previews/desktop.png)

### Mobile — giao diện sáng, thanh điều hướng thu gọn
<img src="docs/previews/mobile.png" alt="Trang chủ Keybox Hub trên mobile với thanh điều hướng thu gọn" width="375">

## Chạy dự án

Yêu cầu Node.js 22+.

```bash
npm ci
cp .env.example .env
# Điền KEYBOX_ADMIN_PASSWORD trong .env trên máy chủ, không commit file này.
node --env-file=.env src/server.js
```

Mặc định server lắng nghe tại `127.0.0.1:8098`; dùng reverse proxy để phục vụ HTTPS. Chỉ proxy loopback được tin cậy khi xác định IP. File trong `data/` được tạo khi chạy; SQLite, mật khẩu, token và cấu hình riêng không được đưa vào phiên bản hiện tại.

### CDN tải xuống (Cloudflare R2 / S3 miễn phí)

Để giảm tải và tránh DDoS trực tiếp vào VPS khi người dùng tải `keybox.xml`, cấu hình thêm các biến `KEYBOX_CDN_*` trong `.env` (tương thích Cloudflare R2 miễn phí 10GB, miễn phí egress, hoặc mọi object storage chuẩn S3):

- `KEYBOX_CDN_ENDPOINT`: `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`
- `KEYBOX_CDN_BUCKET`: Tên bucket R2 (bật Public Development URL hoặc gắn Custom Domain)
- `KEYBOX_CDN_ACCESS_KEY_ID` & `KEYBOX_CDN_SECRET_ACCESS_KEY`: R2 API Token (quyền Object Read & Write)
- `KEYBOX_CDN_PUBLIC_URL`: URL công khai của bucket (ví dụ `https://dl.keybox.hzzmonet.io.vn` hoặc `https://pub-xxx.r2.dev`)
- `KEYBOX_CDN_REGION`: `auto` (mặc định cho R2)

Khi bật, mỗi lần kho keybox thay đổi (thêm mới, hạ cấp hoặc xóa key bị thu hồi), server tự đồng bộ các file `keybox.xml`, `rkp.xml`, `hw.xml`, `strong.xml`, `device.xml`, `by-id/<id>.xml` và `status.json` lên R2. `GET /api/download` chỉ trả `302` sang CDN khi có URL đã đồng bộ. Nếu chưa có URL, API trả `503` thay vì gửi XML từ server; `?direct=1` và `?format=json` không bỏ qua quy tắc này. Có thể kiểm tra trạng thái và đồng bộ thủ công qua `GET /api/admin/cdn` và `POST /api/admin/cdn-sync`.

## Quản trị

Mở `/admin`, đăng nhập bằng mật khẩu quản trị. Phiên bearer chỉ giữ trong bộ nhớ trang, hết hạn sau 8 giờ hoặc khi restart.

- Quản lý keybox, nguồn, lịch kiểm tra/quét/làm mới trình duyệt và rate limit theo IP.
- Chọn theme, màu nhấn, độ đặc thẻ 0–100%, độ tối nền 0–100%, blur 0–100px.
- Background desktop/mobile riêng, ảnh hoặc video, poster và nhạc nền. Nhạc cần tương tác của người xem.
- Media hỗ trợ URL HTTPS hoặc tài nguyên trong `/images/`. Ảnh nền nằm tại [`public/images/bg.jpg`](public/images/bg.jpg), dùng đường dẫn `/images/bg.jpg`. Bản quyền hình thuộc chủ sở hữu gốc; chuyển từ ảnh nền đang dùng, không xác lập quyền sở hữu hình.
- Lưu cấu hình Webhook/Telegram chung **không gửi tin thử**. Cấu hình gửi riêng theo token đã tắt; token cũ vẫn dùng cho xác thực API.
- Token API được cấp và thu hồi trong quản trị, chỉ hiển thị nguyên giá trị lúc cấp.

Cấu hình riêng lưu tại `data/notification-settings.json` và `data/site-settings.json`, quyền 0600, được bỏ qua trong Git. Mật khẩu dùng scrypt, token truy cập lưu dạng hash. Giữ kín file cấu hình vì thông tin kênh gửi cần được lưu để sử dụng.

### Nguồn cộng đồng

Người xem có thể thêm nguồn HTTPS ngay trên trang chủ, **không cần đăng nhập**. Thêm nguồn không quét ngay; giới hạn theo IP áp dụng để giảm lạm dụng. Sửa, xóa, bật/tắt và quét thủ công vẫn yêu cầu quản trị.

### API chính

| API | Quyền | Công dụng |
| --- | --- | --- |
| `GET /api/status` | Công khai | Trạng thái `strong`, `device` hoặc `unavailable`, metadata keybox, số key theo hãng (`manufacturers`) và key nằm trong từng link profile (`cdn_download_details`) |
| `GET /api/update` | Công khai | Bản rút gọn của `/api/status` cho client chỉ cần mốc cập nhật và số key theo hãng |
| `GET /api/logs` | Công khai | Sự kiện gần đây; phân biệt `expired`, `invalid` và `banned` |
| `GET /api/download?profile=rkp` | Công khai | Tải theo profile; hỗ trợ `hw`, `id` |
| `POST /api/upload`, `/api/repair` | Công khai, giới hạn IP | Kiểm tra/tải lên và sửa XML |
| `GET/POST /api/sources` | Công khai, POST giới hạn IP | Danh sách/thêm nguồn |
| `GET /api/site-settings` | Công khai | Giao diện/media và chu kỳ trình duyệt |
| `POST /api/notifications/admin/login` | Mật khẩu | Tạo phiên quản trị |
| `GET/PUT /api/admin/settings` | Admin | Cấu hình website |
| `GET/PUT /api/admin/notifications` | Admin | Kênh thông báo chung, che secret |
| `/api/admin/keys`, `/api/admin/sources` | Admin | Quản lý keybox/nguồn |
| `POST /api/admin/check-now`, `/api/admin/loot` | Admin | Kiểm tra/quét thủ công |
| `/api/notifications/admin/subscriptions` | Admin | Cấp/danh sách/thu hồi token API |
| `POST /api/report` | Token API hoặc admin | Báo trạng thái keybox |

API bảo vệ dùng `Authorization: Bearer <token>`. Các endpoint cấu hình/thử thông báo của subscriber cũ trả về `410`.

## Thông báo và bot

Thông báo chung được cấu hình trong `/admin`; không tự lấy đích gửi từ môi trường hay subscriber cũ. Sự kiện gồm `keybox.added`, `keybox.banned`, `keybox.status_changed`. Payload thông báo chỉ chứa metadata, không chứa XML, private key hoặc IP. Gửi nền có timeout; không có hàng đợi lưu bền hoặc retry.

Mỗi sự kiện mang đủ dữ liệu để bên nhận cập nhật trạng thái mà không phải gọi lại API: `keybox.manufacturer`, `is_rkp`, `last_checked_at`, mảng `serials`, và `certificate` gồm `overall`, `root`, `chain_valid`, `leaf_serial`, `expires_at`, `revocation`. Với sự kiện `banned`, `certificate` lấy từ lần kiểm tra đã kết luận key hỏng, nên `revocation`/`overall` phản ánh đúng lý do bị loại chứ không phải trạng thái tốt trước đó.

Bot Telegram tải keybox là module riêng: ưu tiên `TELEGRAM_BOT_TOKEN` trong môi trường, sau đó token bot của subscriber cũ nếu có. Bot hỗ trợ `/status`, `/list`, `/keybox`, `/help`. Long polling có thể khởi động cùng dịch vụ nếu đã cấu hình token; không bật trên môi trường kiểm thử với thông tin thật.

Tin nhắn dùng HTML của Telegram: `/status` tóm tắt pool kèm thanh tỉ lệ theo hãng, `/list` ghi hãng trên từng keybox, caption của file gửi kèm ghi hãng của đúng key đó. `/status` và `/list` có nút inline chuyển qua lại; nút được xử lý qua `callback_query` trong cùng long-polling loop.

## Kiểm thử

```bash
npm test
```

Không chạy test với thông tin kênh gửi production. API test dùng dữ liệu tạm và giả lập mạng; kiểm tra phạm vi cô lập của các test khác trước khi chạy trên máy chủ đang phục vụ.

## Dữ liệu đã được theo dõi trước đây

SQLite/WAL và trust cache được bỏ khỏi phiên bản hiện tại nhưng vẫn có thể tồn tại trong lịch sử Git cũ. Không xem thao tác ignore/untrack là xóa lịch sử hoặc thu hồi thông tin đã công khai. File runtime trên máy chủ không bị xóa.
