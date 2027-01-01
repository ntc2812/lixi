# Lì Xì Túi Mù · Xuân Đinh Mùi 2027

## Dùng thử trên máy

Dự án dùng Node.js 24. Chạy trong thư mục dự án.

```powershell
npm ci
npm run build
npm start
```

- Mở [trang quản trị](http://127.0.0.1:3000/chungtrongsae/) trên máy đang chạy ứng dụng.
- Lần đầu, ứng dụng tạo khóa ngẫu nhiên trong tệp `.dev.vars`. Sao chép phần sau dấu `=` của dòng `ROOM_ADMIN_KEY` để đăng nhập. Chỉ dùng khóa này cho môi trường cục bộ.
- Chọn tiền tối thiểu, tối đa, bước tiền hoặc số bước và số lượt mở. Nhấn **Tạo phòng** rồi lưu liên kết hoặc mã 8 ký tự. Phòng mới không thay đổi các phòng đã tạo. Đăng xuất sau khi dùng máy chung.
- Người nhận mở liên kết hoặc vào [trang chủ](http://127.0.0.1:3000/) và nhập mã. Địa chỉ 127.0.0.1 chỉ sử dụng được trên chính máy chạy ứng dụng. Để gửi bạn bè qua Internet, triển khai lên Cloudflare.

## Đưa lên Cloudflare Pages

Ứng dụng dùng [Pages Functions](https://developers.cloudflare.com/pages/functions/get-started/) và [D1](https://developers.cloudflare.com/pages/functions/bindings/) cùng tên miền để kiểm soát quyền tạo phòng và lượt nhận. GitHub Pages thuần tĩnh sẽ thiếu hai chức năng này.

1. Tạo một D1 database trong tài khoản Cloudflare của bạn. Khai báo binding `DB` của production trong tệp cấu hình riêng và dùng `npx wrangler d1 migrations apply DB --config <tệp-cấu-hình> --remote`. Nếu chạy SQL thủ công, chạy lần lượt các tệp trong `migrations/` theo thứ tự số, mỗi tệp đúng một lần. Với cơ sở dữ liệu đã có `step_vnd` và chưa có `opens_at`, chỉ cần chạy `0003_room_schedule.sql`. Bản cập nhật giữ nguyên các phòng và lượt đã nhận.
2. Tạo dự án Pages từ kho Git chứa bản sửa. Đặt thư mục gốc là gốc dự án, build command `npm run build`, thư mục kết quả `out`, biến `NODE_VERSION` là `24`. Thư mục `functions/` nằm cùng cấp với `package.json`. Cần triển khai từ Git hoặc Wrangler để đóng gói cả Functions.
3. Trong **Settings → Bindings**, gắn D1 database ở bước 1 với tên `DB`. Trong **Variables and Secrets**, tạo secret `ROOM_ADMIN_KEY` ngẫu nhiên riêng cho production, từ 8 đến 256 ký tự. Dùng trình quản lý mật khẩu để tạo và lưu khóa. Không để khóa trong Git, đường dẫn, mã trình duyệt hoặc biến `NEXT_PUBLIC_*`.
4. Chọn ngày tương thích từ 2026-06-01, triển khai lại sau khi đổi binding hoặc secret. Nếu dùng preview, cấu hình D1 và khóa riêng cho preview.
5. Mở `https://<tên-miền>/chungtrongsae/` và đăng nhập bằng khóa production. Tạo một phòng thử có 1 lượt. Mở liên kết ở hai trình duyệt, nhập hai số tài khoản khác nhau để kiểm tra giới hạn. Sau đó thử lại tài khoản đã nhận.

Không có khóa mặc định công khai. Thiếu khóa hoặc khóa quá ngắn sẽ khóa quyền tạo phòng. Phiên quản trị dùng cookie HttpOnly trong 8 giờ. Đổi secret và triển khai lại để thu hồi các phiên cũ.

## Hẹn giờ và quản lý phòng

- Trong **Tạo phòng → Hẹn giờ**, chọn giờ mở và giờ đóng theo giờ Việt Nam (UTC+7). Có thể chỉ đặt một trong hai. Phòng mặc định mở ngay và không có hạn chót. Có thể chọn nhanh thời gian đóng sau 15 phút, 1 giờ hoặc 1 ngày. Kiểm tra mốc giờ hiển thị trước khi lưu.
- Máy chủ nhận lượt mới từ đúng thời điểm mở đến trước thời điểm đóng. Người đang chờ có thể lưu trước số tài khoản, thao tác này chưa giữ lượt. Người đã nhận vẫn có thể xem lại khi hết giờ.
- **Phòng đã tạo** hiển thị trạng thái, số lượt đã nhận, mức tiền và lịch theo từng trang. Chọn **Hẹn giờ** để sửa lịch, hoặc **Bỏ hẹn giờ → Lưu lịch** để bỏ giới hạn thời gian. Sửa lịch không làm mới số lượt.
- Nhấn biểu tượng thùng rác hoặc chọn nhiều phòng trên cùng trang rồi xác nhận **Xoá vĩnh viễn**. D1 xoá các phòng đã chọn cùng lượt nhận tương ứng. Mã và liên kết cũ sẽ không còn hoạt động. Hết giờ không tự xoá dữ liệu.

## Quy tắc nhận lì xì

- Hai đầu khoảng tiền là số đồng nguyên dương, tối đa 13 chữ số theo [VietQR Quick Link](https://www.vietqr.io/qr-dong). Đặt hai đầu bằng nhau để tặng số tiền cố định. Mặc định 10.000–50.000 đ, bước 1.000 đ, 10 lượt, hỗ trợ tối đa 10.000 lượt mỗi phòng.
- Nhập **Bước tiền** hoặc **Số bước**, ô còn lại sẽ tự tính. Ví dụ từ 10.000 đến 50.000 đ, bước 5.000 đ tương ứng với 8 bước và 9 mức tiền có thể nhận, tính cả hai đầu. Khoảng tiền phải chia đều thành các bước nguyên đồng. Các tài khoản khác nhau có thể nhận cùng một mức tiền.
- Máy chủ giữ lượt khi nhận yêu cầu xác nhận tài khoản trong phòng. Việc lưu sẵn thông tin ở trang chủ hoặc vào xem phòng chưa giữ lượt. Cào thẻ chỉ hiển thị kết quả.
- D1 kiểm tra trần và ghi nhận trong [cùng một giao dịch](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch). Ràng buộc duy nhất theo phòng và số tài khoản. Cùng số tài khoản, kể cả đổi ngân hàng, sẽ xem lại đúng số tiền đã nhận. Khách khác thấy thông báo hết lượt sau tối đa một chu kỳ cập nhật khoảng 4 giây khi có mạng. Máy chủ từ chối ngay nếu hết lượt.
- Máy chủ kiểm tra định dạng số tài khoản, không xác minh chủ sở hữu. Một người dùng nhiều số tài khoản khác nhau có thể nhận nhiều suất. Chỉ chia sẻ mã phòng với những người được mời.
- Trình duyệt lưu tài khoản trên máy. Có thể xóa trong **Tài khoản**. Máy chủ nhận số tài khoản qua cùng tên miền và chỉ lưu giá trị băm theo phòng cùng số tiền trong D1. Người có mã phòng và biết số tài khoản có thể xem lại kết quả của số đó.
- Khi hiển thị QR, trình duyệt gửi BIN, số tài khoản, số tiền và lời chúc tới [VietQR Quick Link](https://www.vietqr.io/qr-dong) theo mẫu `qr_only.svg`. Người tặng kiểm tra người nhận và xác nhận chuyển tiền trong ứng dụng ngân hàng. Website không tự chuyển tiền hoặc kiểm tra giao dịch.
- Danh sách [ngân hàng VietQR](https://www.vietqr.io/api-bank) được đóng gói trong `constants/banks.json`. Cập nhật tệp khi có thay đổi mã ngân hàng. Phông chữ, hình nền, ảnh bao và Three.js được phục vụ từ chính website. Không có nhạc nền.
- Các phòng thử cũ trong RAM không có dữ liệu để chuyển sang D1. Tạo phòng mới và dùng liên kết mới.

## Phát triển và kiểm thử

Chạy `npm run dev` để dùng Next.js trên cổng 3000 và Pages Functions cục bộ trên 8788. Chạy bộ kiểm thử ở cửa sổ khác.

```powershell
npm run lint
npm test
npm run test:rooms
```

Khi kiểm thử bản build với `npm start`, chạy `$env:TEST_PORT='3000'` trước `npm run test:rooms`. Kiểm thử tích hợp tạo phòng trong D1 cục bộ và kiểm tra đăng nhập, giới hạn đồng thời, gửi trùng, số tiền cố định và tách dữ liệu từng phòng.

Các hàm xử lý yêu cầu của ứng dụng nằm trong `functions/api/`. Không đưa `.dev.vars` hoặc `.wrangler/` lên máy chủ.
