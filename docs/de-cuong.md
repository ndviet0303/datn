# Đề cương đồ án tốt nghiệp (bản nháp 2)

> Trạng thái: bản nháp để trao đổi với giảng viên hướng dẫn. Bản 2 mở rộng từ một mô-đun (chợ dư) thành ba mô-đun: quản lý kho, chợ dư, dự đoán nhu cầu. Các mục đánh dấu **[giả định]** là chỗ mình tự đặt, cần bạn xác nhận. Mục 15 liệt kê những điều chưa xác minh.

## 1. Tên đề tài

**Xây dựng hệ thống quản lý kho theo lô, chợ tiêu thụ thực phẩm dư cuối ngày và dự đoán nhu cầu cho cửa hàng ăn uống quanh trường đại học.**

Tên rút gọn nếu khoa giới hạn độ dài: *Chợ Dư: quản lý kho, bán suất dư cuối ngày và dự đoán lượng làm cho quán ăn quanh trường.*

Tên sản phẩm dùng trong thiết kế: **Chợ Dư**.

## 2. Lý do chọn đề tài

- Việt Nam thất thoát và lãng phí khoảng 8,8 triệu tấn thực phẩm mỗi năm dọc chuỗi cung ứng [1]. Báo chí trong nước dẫn con số hơn 8 triệu tấn, tương đương khoảng 3,9 tỷ USD, gần 2% GDP [2][3].
- Nguồn cung tiềm năng rất lớn: năm 2025 cả nước có khoảng 329.500 cửa hàng ăn uống [4]. Phần lớn không có kênh nào để bán nốt hàng làm trong ngày ngoài việc tự giảm giá tại quầy.
- Mô hình bán suất dư giảm giá qua ứng dụng đã được chứng minh ở nước ngoài: Too Good To Go có hơn 100 triệu người dùng và 175.000 đối tác tại 19 nước [5]. Trong khu vực có Yindii (Thái Lan, Singapore, Hồng Kông) [6] và Surplus (Indonesia) [7].
- Ở Việt Nam, mình chưa tìm thấy ứng dụng nào đang vận hành theo mô hình này. Tiền lệ gần nhất là muonangi.com năm 2019 [8].
- Sinh viên là nhóm nhạy cảm về giá và tập trung theo địa lý quanh trường, phù hợp để thí điểm.

**Vì sao thêm kho và dự đoán.** Chợ dư chỉ xử lý phần ngọn: hàng đã dư rồi mới tìm người mua. Hai mô-đun còn lại xử lý phần gốc và phần giữa:

- *Kho theo lô* ghi lại mỗi mẻ làm lúc nào, hết hạn lúc nào, còn bao nhiêu. Đây là nguồn dữ liệu cho cả hai mô-đun kia: suất đăng lên chợ lấy giờ làm ra từ lô, và số chốt cuối ngày là dữ liệu huấn luyện cho dự đoán.
- *Dự đoán nhu cầu* gợi ý lượng nên làm cho ngày mai, để quán làm ít dư hơn ngay từ đầu.

Ba mô-đun nối thành một vòng: ghi lô → bán trong ngày → cảnh báo dư → đăng chợ → chốt cuối ngày → dự đoán ngày mai.

## 3. Khảo sát giải pháp tương tự

| Hệ thống | Nơi hoạt động | Cách làm | Điểm đáng học | Hạn chế đã được ghi nhận |
|---|---|---|---|---|
| Too Good To Go [5][9] | 19 nước, chưa thấy ở Việt Nam | "Túi bất ngờ" giá bằng khoảng 1/3 giá gốc, nhận tại quán | Nền tảng giữ quyền định giá | Mức giảm cố định quá sâu ở nhiều thành phố, cửa hàng không tham gia [9] |
| Yindii [6][10] | Thái Lan, Singapore, Hồng Kông | Đối tác phải giảm 50% | Hơn nửa triệu suất đến hết 2025 | Người dùng phàn nàn hàng hết quá nhanh |
| Surplus [7] | Indonesia | Bán hàng tồn và hàng xấu mã giảm giá | Hơn 110.000 người dùng | Phụ thuộc tài trợ |
| muonangi.com [8] | TP.HCM, 2019 | Cổng săn món giảm tới 50% cuối ngày | Yêu cầu đối tác có giấy phép, chứng nhận an toàn thực phẩm, camera | Báo chí đặt câu hỏi: làm sao biết món là của hôm nay |

Phần khảo sát phần mềm quản lý kho và dự đoán nhu cầu cho quán ăn nhỏ ở Việt Nam **chưa làm**, xem mục 15.

**Khoảng trống đề tài nhắm tới:**

1. *Niềm tin.* Người mua không có cách kiểm tra suất ăn được làm khi nào.
2. *Định giá.* Giá cố định một mức cho mọi nơi không tối ưu [9]; để cửa hàng tự đặt giá hoàn toàn cũng không tốt (doanh số ước giảm 58–83% [9]).
3. *Dữ liệu của chính quán.* Các nền tảng ở bảng trên chỉ là kênh bán; quán không nhận lại gì để làm ít dư hơn vào hôm sau.
4. *Bối cảnh Việt Nam.* Chưa có nghiên cứu nào mình tìm được về ý định mua thực phẩm dư cuối ngày của người tiêu dùng trong nước.

**Khác gì muonangi.com:** đề tài thu hẹp vào một khu vực quanh trường, chỉ nhận tại quán, giá do nền tảng kiểm soát và hạ dần theo giờ, mỗi suất đăng gắn với một lô trong kho có giờ làm ra, và quán được gợi ý lượng làm cho hôm sau. Đây là khác biệt về thiết kế; đề tài không khẳng định sẽ thành công về thương mại.

## 4. Mục tiêu

**Mục tiêu tổng quát:** xây dựng và đánh giá một hệ thống web giúp cửa hàng ăn uống nhỏ theo dõi hàng làm trong ngày, bán nốt phần dư cho sinh viên trước giờ đóng cửa, và điều chỉnh lượng làm cho ngày hôm sau.

**Mục tiêu cụ thể:**

1. Hoàn thành hệ thống chạy được với ba vai trò (người mua, chủ quán, quản trị) và ba mô-đun (kho, chợ dư, dự đoán).
2. Kho: ghi lô, theo dõi hạn dùng, chốt cuối ngày; số liệu nhập, xuất, hủy khớp nhau.
3. Chợ dư: cài đặt giá giảm dần theo giờ và so sánh với giá cố định bằng mô phỏng; bảo đảm không bán vượt số suất khi nhiều người giữ chỗ cùng lúc.
4. Dự đoán: gợi ý lượng làm ngày mai cho từng mặt hàng, đo sai số so với các cách đoán đơn giản.
5. Khảo sát mức sẵn sàng sử dụng của sinh viên và chủ quán.

## 5. Đối tượng và phạm vi

**Trong phạm vi:**

- Cửa hàng ăn uống và tiệm bánh trong bán kính đi bộ hoặc xe máy ngắn quanh một trường đại học **[giả định: chọn trường của bạn]**.
- Hàng làm trong ngày: bánh, cơm hộp, đồ ăn chế biến sẵn, đồ uống pha sẵn.
- Kho thành phẩm: quản lý theo mặt hàng bán ra và theo lô làm trong ngày.
- Nhận tại quán, thanh toán trực tiếp cho quán khi nhận.
- Dự đoán theo ngày cho từng mặt hàng của từng quán.

**Ngoài phạm vi:**

- Kho nguyên liệu, định mức nguyên liệu, nhà cung cấp, giá vốn.
- Tích hợp máy bán hàng (POS); số bán tại quán do chủ quán nhập khi chốt ngày.
- Giao hàng tận nơi.
- Tích hợp cổng thanh toán trực tuyến.
- Hàng đóng gói đã quá hạn sử dụng; đồ ăn tự nấu tại nhà.
- Nhánh quyên góp cho tổ chức từ thiện: Việt Nam chưa có luật miễn trừ trách nhiệm cho bên quyên góp [1], nên để làm hướng phát triển.
- Ứng dụng di động gốc; sản phẩm là web ưu tiên di động.

## 6. Câu hỏi nghiên cứu

- **CH1.** So với giá cố định, giá giảm dần theo giờ thay đổi thế nào tỷ lệ bán hết và doanh thu thu hồi của cửa hàng?
- **CH2.** Cơ chế giữ chỗ có bảo đảm đúng số suất dưới tải đồng thời cao không, và độ trễ ra sao?
- **CH3.** Với dữ liệu chốt ngày của một quán nhỏ, mô hình dự đoán có sai số thấp hơn cách đoán đơn giản ("bằng cùng thứ tuần trước") không, và cần bao nhiêu ngày dữ liệu để đạt được điều đó?
- **CH4.** Sinh viên và chủ quán có sẵn sàng dùng không, và điều gì khiến họ ngại?

## 7. Chức năng theo vai trò

**Người mua (sinh viên)**

- Đăng ký, đăng nhập.
- Xem suất dư gần mình theo khoảng cách và danh mục, dạng danh sách hoặc bản đồ.
- Xem chi tiết suất: giờ làm ra, hạn dùng, giá hiện tại và lịch giá sẽ hạ.
- Giữ chỗ, nhận mã nhận hàng (mã QR và mã 4 ký tự).
- Xem đơn đang giữ, đã nhận, đã hủy.
- Xem trang quán, đánh giá sau khi nhận, gửi khiếu nại.
- Nhận thông báo khi quán yêu thích đăng suất mới.

**Chủ quán**

- *Chung:* đăng ký quán và tải lên giấy chứng nhận an toàn thực phẩm; sửa hồ sơ quán; xem tổng quan trong ngày.
- *Kho:* quản lý danh mục mặt hàng (đơn vị, giá gốc, hạn sau khi làm); ghi lô mới; xem tồn kho theo lô với trạng thái còn hạn, sắp hết hạn, hết hạn; chốt cuối ngày (đã bán, hủy, còn dư); xem lịch sử nhập, xuất, hủy.
- *Chợ dư:* đăng suất dư từ một lô (số suất, giá bắt đầu, khung giờ nhận, lịch hạ giá); theo dõi suất đang đăng; trao suất bằng cách quét mã của người mua; xem và trả lời đánh giá.
- *Dự đoán:* xem gợi ý lượng làm ngày mai; nhận cảnh báo dư trong ngày kèm gợi ý đăng chợ; xem dự đoán so với thực tế.

**Quản trị**

- Xem tổng quan hệ thống: số quán, số suất đã nhận, tỉ lệ nhận hàng, khiếu nại đang mở.
- Duyệt hồ sơ quán.
- Cấu hình giới hạn giá và thời gian giữ chỗ.
- Xử lý khiếu nại, nhắc nhở quán.

## 8. Mô-đun quản lý kho

- **Mặt hàng** có đơn vị, giá gốc và "hạn sau khi làm" tính bằng giờ. Hạn này được điền sẵn khi ghi lô, chủ quán sửa được cho từng lô.
- **Lô** là một mẻ làm ra: mặt hàng, số lượng, giờ làm, hạn dùng. Tồn kho được tính theo lô, không theo tổng.
- **Trạng thái lô** tự chuyển theo thời gian: còn hạn → sắp hết hạn → hết hạn. Lô sắp hết hạn có lối tắt "Đăng lên chợ"; lô hết hạn có lối tắt "Ghi hủy".
- **Chốt cuối ngày** là thao tác bắt buộc để khép sổ một ngày. Với mỗi mặt hàng, chủ quán nhập số đã bán tại quán và số hủy; hệ thống tính số còn dư và kiểm tra `đã làm = bán tại quán + bán qua chợ dư + hủy + còn dư`.
- **Lịch sử kho** ghi mọi biến động (nhập, xuất bán tại quán, xuất đăng chợ dư, hủy) kèm lô và thời điểm, xuất được ra tệp CSV.

Lý do chọn chốt ngày thay vì ghi từng lượt bán: quán nhỏ không có POS và không có người đứng nhập liệu. Một lần nhập cuối ngày là mức tối thiểu để có dữ liệu cho dự đoán. Hệ quả: hệ thống không biết số bán tại quán theo từng giờ, xem ảnh hưởng ở mục 10.2.

## 9. Mô-đun chợ dư

### 9.1. Niềm tin

- Quán chỉ được đăng sau khi hồ sơ được duyệt.
- Mỗi suất đăng phải lấy từ một lô trong kho, nên luôn có giờ làm ra và hạn dùng; số suất đăng không vượt số còn lại của lô.
- Suất tự đóng khi hết khung giờ nhận hoặc khi lô hết hạn.
- Chỉ người đã nhận hàng mới được đánh giá.
- Khi có khiếu nại, quản trị và quán đối chiếu được với ghi nhận của lô.

Giới hạn cần nói rõ: giờ làm ra vẫn do quán tự khai khi ghi lô. Hệ thống làm cho thông tin nhất quán và truy lại được, không chứng minh được nó đúng.

### 9.2. Định giá giảm dần theo thời gian

- Nền tảng đặt giới hạn chung: mức giảm bắt đầu tối thiểu, mức giảm tối đa, mỗi lần hạ thêm bao nhiêu, cách nhau bao lâu. Bản thiết kế dùng 20%, 60%, 10% và 30 phút.
- Giá hạ theo bậc từ lúc đăng đến lúc hết khung giờ nhận:
  `giá(t) = giá_gốc × (1 − d(t))`, với `d(t) = min(d_max, d_bắt_đầu + k × bước)` và `k` là số khoảng thời gian đã trôi qua.
- Chủ quán chọn mức bắt đầu trong giới hạn; quản trị có thể cho phép quán tự sửa lịch.
- Giá được chốt tại thời điểm người mua giữ chỗ.
- Bản đầu dùng một bộ giới hạn cho toàn hệ thống; giới hạn theo danh mục là hướng mở rộng.
- **Mô phỏng để trả lời CH1:** sinh ngẫu nhiên người mua với mức sẵn sàng chi trả khác nhau, so sánh ba chính sách: giá cố định bằng 1/3 giá gốc (kiểu Too Good To Go), giảm cố định 50% (kiểu Yindii), và giảm dần theo bậc. Đo tỷ lệ bán hết, doanh thu thu hồi, số suất còn dư.

### 9.3. Giữ chỗ không bán vượt

- Giữ chỗ trừ số suất còn lại bằng một thao tác nguyên tử trong cơ sở dữ liệu.
- Mỗi lượt giữ chỗ có hạn nhận: thời điểm đến trước giữa hết khung giờ nhận và thời gian giữ tối đa do quản trị cấu hình. Quá hạn thì đơn tự hủy và suất được mở bán lại qua tác vụ nền.
- Người mua bỏ nhận nhiều lần bị giới hạn quyền đặt.
- **Kiểm thử để trả lời CH2:** bắn N yêu cầu đồng thời vào K suất, kỳ vọng đúng K lượt thành công; ghi lại độ trễ.

## 10. Mô-đun dự đoán nhu cầu

Gọi đúng tên: đây là bài toán dự báo chuỗi thời gian theo ngày, giải bằng mô hình thống kê và học máy cổ điển [11]. Đề tài không dùng mô hình ngôn ngữ lớn.

### 10.1. Gợi ý lượng làm ngày mai

- **Đầu vào:** số chốt cuối ngày của từng mặt hàng (đã làm, bán tại quán, bán qua chợ dư, hủy, còn dư), thứ trong tuần. Lịch nghỉ, lịch thi và thời tiết là đặc trưng bổ sung nếu kịp **[giả định]**.
- **Đại lượng dự đoán:** nhu cầu trong ngày, lấy xấp xỉ bằng số bán tại quán cộng số bán qua chợ dư. Ngày bán hết sớm thì nhu cầu thật cao hơn số bán; đề tài ghi nhận sai lệch này và không xử lý ở bản đầu.
- **Các mô hình so sánh:**
  1. Bằng cùng thứ tuần trước.
  2. Trung bình cùng thứ của 4 tuần gần nhất. Đây là cách bản thiết kế đang hiển thị.
  3. San bằng mũ có mùa vụ theo tuần.
  4. Hồi quy trên cây tăng cường với đặc trưng lịch **[giả định: chỉ làm nếu đủ dữ liệu]**.
- **Đầu ra:** một con số gợi ý và một khoảng "thường bán" cho mỗi mặt hàng, kèm một câu giải thích dựa trên dữ liệu nào.
- **Ngưỡng dữ liệu**, tính theo số ngày đã chốt của từng mặt hàng **[giả định: hai mốc 7 và 14 là số tự chọn, sẽ kiểm lại bằng kiểm tra lùi]**:
  - Dưới 7 ngày: chưa đưa gợi ý. Bảy ngày là một chu kỳ tuần trọn vẹn, tức mỗi thứ có ít nhất một quan sát. Màn hình cho biết còn thiếu mấy ngày và dẫn sang chốt cuối ngày.
  - Từ 7 đến 13 ngày: có gợi ý, gắn nhãn "Ít dữ liệu", dùng trung bình đơn giản của các ngày đã có.
  - Từ 14 ngày: dùng các mô hình ở trên.
  - Quán chưa có mặt hàng nào đủ 7 ngày thì cả màn "Dự đoán ngày mai" hiện trạng thái "Chưa đủ số liệu để dự đoán".
- **Đánh giá để trả lời CH3:** kiểm tra lùi theo thời gian (huấn luyện đến ngày t, đoán ngày t+1, trượt dần). Đo sai số tuyệt đối có trọng số (WAPE) và độ chệch (số ngày đoán cao, đoán thấp). Màn "So với thực tế" hiển thị cùng các số này cho chủ quán.

### 10.2. Cảnh báo dư trong ngày

- Mục đích: nhắc chủ quán đăng chợ sớm, khi còn đủ thời gian bán.
- Vì không có số bán theo giờ (mục 8), bản đầu cảnh báo dựa trên ba thứ hệ thống biết chắc: số còn lại của lô sau các lần đăng chợ, thời gian còn lại đến hạn dùng, và lượng dư của các ngày cùng thứ trước đó **[giả định]**.
- Mỗi cảnh báo kèm một gợi ý cụ thể: đăng bao nhiêu suất, bắt đầu giảm bao nhiêu phần trăm.
- Bản thiết kế có dòng "so tốc độ bán hôm nay với dự đoán". Muốn làm đúng như vậy thì chủ quán phải cập nhật tồn trong ngày; đây là điểm cần quyết định, xem mục 15.

### 10.3. Nơi chạy mô hình

- Mô hình 1–3 đủ nhẹ để cài trực tiếp trong backend, chạy bằng tác vụ định kỳ sau khi quán chốt ngày.
- Thí nghiệm so sánh mô hình làm ngoại tuyến bằng sổ tay Python, kết quả đưa vào báo cáo **[giả định]**.

## 11. Kiến trúc và công nghệ

Theo đúng những gì đang có trong repo và trong `openspec/`:

| Lớp | Công nghệ | Vai trò |
|---|---|---|
| Backend | Laravel for Rust 0.2, chỉ phục vụ API dưới `/api` | Xử lý nghiệp vụ, xác thực bằng token, hàng đợi, tác vụ định kỳ |
| Cơ sở dữ liệu | PostgreSQL | Dữ liệu chính, giao dịch giữ chỗ |
| Bộ nhớ đệm, hàng đợi | Redis | Bộ nhớ đệm danh sách suất, hàng đợi tác vụ |
| Frontend | Nuxt 4, Vue 3 | Giao diện ưu tiên di động; quản trị và vài màn chủ quán dùng khung máy tính |
| Thời gian thực | Phát sự kiện (broadcasting) của framework | Cập nhật số suất còn lại và giá |

- Backend theo kiến trúc Clean/Hexagonal trong một crate, bốn lớp `domain`, `application`, `infrastructure`, `http`; quy tắc phụ thuộc được kiểm tra bằng một bài kiểm thử quét mã nguồn.
- Tám ngữ cảnh nghiệp vụ: `identity`, `shop`, `inventory`, `marketplace`, `reservation`, `feedback`, `forecast`, `admin`. Mỗi ngữ cảnh được dựng bằng một thay đổi riêng trong `openspec/`.
- Tìm theo vị trí: phạm vi chỉ quanh một trường nên tính khoảng cách trực tiếp từ toạ độ là đủ; chưa cần PostGIS **[giả định]**.

## 12. Thiết kế giao diện

Đã có bản thiết kế cho toàn bộ màn hình, cả giao diện sáng và tối:

- Design system (token màu, chữ, khoảng cách; 29 component; 30 icon): https://claude.ai/artifact/TKy478im5dDpRJ41C4AgDe
- Mockup 36 màn: https://claude.ai/artifact/XBC8BhKCBxAB5z8SFDwQXG

| Vai trò | Số màn | Ghi chú |
|---|---|---|
| Người mua | 9 màn điện thoại, 8 màn web | Web dùng menu trái thay thanh điều hướng dưới |
| Chủ quán | 15 | Chung 3, kho 5, chợ dư 4, dự đoán 3 |
| Quản trị | 4 | Khung máy tính |

Hai đường dẫn trên là artifact riêng tư; khi nộp cần xuất ảnh hoặc chia sẻ lại.

## 13. Mô hình dữ liệu sơ bộ

Tên bảng bằng tiếng Anh theo quy ước trong `openspec/`.

- *Tài khoản và quán:* `users` (có vai trò), `personal_access_tokens`, `shops` (toạ độ, giờ mở cửa, trạng thái duyệt), `shop_documents`.
- *Kho:* `items` (mặt hàng, đơn vị, giá gốc, hạn sau khi làm), `batches` (lô: số lượng, giờ làm, hạn dùng), `stock_movements` (nhập, xuất, hủy), `day_closings` và các dòng theo mặt hàng.
- *Chợ dư:* `listings` (gắn với một lô; số suất, giá bắt đầu, khung giờ nhận, lịch hạ giá, trạng thái), `price_settings` (giới hạn chung), `reservations` (giá chốt, mã nhận, hạn, trạng thái), `reviews`, `complaints`.
- *Dự đoán:* `forecasts` (mặt hàng, ngày, số gợi ý, khoảng, mô hình đã dùng), `surplus_alerts`.

## 14. Phương pháp đánh giá và kế hoạch

### 14.1. Phương pháp đánh giá

| Câu hỏi | Phương pháp | Kết quả mong đợi |
|---|---|---|
| CH1 | Mô phỏng ba chính sách giá | Bảng so sánh tỷ lệ bán hết và doanh thu thu hồi |
| CH2 | Kiểm thử tải giữ chỗ đồng thời | Không bán vượt; số liệu độ trễ |
| CH3 | Kiểm tra lùi các mô hình dự đoán trên dữ liệu bán hàng theo ngày | Bảng WAPE và độ chệch theo mô hình và theo số ngày dữ liệu |
| CH4 | Khảo sát khoảng 100 sinh viên, phỏng vấn 10–20 chủ quán | Mức sẵn sàng dùng, lý do ngại |
| Chức năng | Kiểm thử tự động cho API, thử nghiệm với vài quán thật nếu được | Tỷ lệ ca kiểm thử đạt |

### 14.2. Kế hoạch thực hiện [giả định: 16 tuần]

| Tuần | Công việc |
|---|---|
| 1–2 | Chốt đề cương, khảo sát sinh viên và chủ quán, tìm nguồn dữ liệu bán hàng |
| 3–4 | Nền backend, tài khoản, hồ sơ quán, duyệt quán; khung giao diện từ design system |
| 5–6 | Kho: danh mục, ghi lô, tồn theo lô, chốt ngày, lịch sử |
| 7–9 | Chợ dư: đăng suất từ lô, giá hạ theo bậc, giữ chỗ, mã nhận hàng, tác vụ hết hạn |
| 10 | Đánh giá, khiếu nại, màn quản trị |
| 11–12 | Dự đoán: gợi ý ngày mai, so với thực tế, cảnh báo dư |
| 13–14 | Mô phỏng định giá, kiểm thử tải, kiểm tra lùi mô hình, thử với người dùng |
| 15–16 | Viết báo cáo, chuẩn bị bảo vệ |

**Thứ tự ưu tiên nếu trễ:** kho và chợ dư phải xong đủ; dự đoán có thể dừng ở mô hình 1–3 và màn "Dự đoán ngày mai"; cảnh báo dư và bản web cho người mua là phần cắt trước.

## 15. Rủi ro và điều chưa xác minh

**Rủi ro**

| Rủi ro | Cách giảm |
|---|---|
| Phạm vi ba mô-đun quá rộng cho một người trong 16 tuần | Theo thứ tự ưu tiên ở mục 14.2; mỗi mô-đun có bản tối thiểu |
| Không có dữ liệu bán hàng thật để đánh giá dự đoán | Xin số liệu của 2–3 quán trong vài tuần; nếu không được thì dùng bộ dữ liệu công khai về bán hàng tiệm bánh và nói rõ trong báo cáo |
| Hội đồng hỏi "AI ở đâu" khi mô hình tốt nhất hoá ra là trung bình đơn giản | Trình bày như một kết quả: với ít dữ liệu, mô hình đơn giản thắng; có bảng so sánh làm bằng chứng |
| Chủ quán không chịu chốt ngày đều | Màn chốt ngày điền sẵn số từ kho và chợ dư, chỉ cần nhập số bán; khảo sát CH4 hỏi thẳng về việc này |
| Hội đồng hỏi "vì sao muonangi không còn mà đề tài này vẫn làm" | Trình bày khác biệt thiết kế ở mục 3; không cam kết thành công thương mại |
| Không mời được quán thật tham gia thử | Dùng dữ liệu mô phỏng cho phần đánh giá; phỏng vấn thay cho thử nghiệm |
| Câu hỏi về trách nhiệm khi người mua bị ngộ độc | Nêu rõ nền tảng chỉ kết nối, quán chịu trách nhiệm về thực phẩm; ghi trong điều khoản; cần đối chiếu luật |
| Mô phỏng định giá bị cho là xa thực tế | Lấy tham số từ khảo sát CH4 thay vì tự đặt |

**Cần bạn quyết định**

- Cảnh báo dư dựa trên số còn lại của lô và lịch sử (mục 10.2), hay thêm bước chủ quán cập nhật tồn trong ngày để so được tốc độ bán.
- Tên đề tài mới ở mục 1 có cần giảng viên duyệt lại không.

**Chưa xác minh**

- Quy định hiện hành về bán thực phẩm gần hết hạn và về trách nhiệm của nền tảng trung gian. Luật An toàn thực phẩm sửa đổi đang được soạn.
- muonangi.com hiện còn hoạt động hay không.
- Chưa kiểm tra trực tiếp App Store và Google Play để chắc chắn không có ứng dụng nội địa tương tự.
- Chưa khảo sát phần mềm quản lý kho và dự đoán nhu cầu cho quán ăn nhỏ đang bán ở Việt Nam.
- Chưa chọn và chưa kiểm tra giấy phép của bộ dữ liệu bán hàng công khai nào cho CH3.
- Chưa tìm tài liệu về sai số dự báo nhu cầu ở quy mô quán nhỏ để có mốc so sánh.
- Bản đầy đủ của tài liệu [1] và báo cáo chi tiết của Surplus chưa đọc được.
- Mẫu đề cương và thời hạn của khoa.

## 16. Tài liệu tham khảo

1. The Global Food Donation Policy Atlas, *Vietnam*. https://atlas.foodbanking.org/country/vietnam/
2. VnBusiness, *Loay hoay với "kho vàng" thức ăn thừa*. https://vnbusiness.vn/loay-hoay-voi-kho-vang-thuc-an-thua.html
3. Tuổi Trẻ News, *Vietnam wastes nearly $4bn in edible food annually*. https://news.tuoitre.vn/print/vietnam-wastes-nearly-4bn-in-edible-food-annually-103250930133910138.htm
4. Báo Đầu tư, *Thị trường F&B Việt Nam 2026* (dẫn báo cáo iPOS.vn và Nestlé Professional). https://baodautu.vn/thi-truong-fb-viet-nam-2026-huong-toi-doanh-thu-760000-ty-dong-quy-mo-333600-cua-hang-d564321.html
5. Wikipedia, *Too Good To Go*. https://en.wikipedia.org/wiki/Too_Good_To_Go
6. Zawya, *Yindii closes 2025 with over half a million meals saved*. https://www.zawya.com/en/economy/global/rescuing-meals-rewriting-waste-yindii-closes-2025-with-over-half-a-million-meals-saved-g6oq28x0
7. P4G, *Surplus Indonesia – Greeneration Foundation*. https://p4gpartnerships.org/pioneering-green-partnerships/surplus-indonesia-greeneration-foundation
8. Phụ Nữ Online, *Ứng dụng săn đồ ăn giá rẻ có thể "tiếp tay" thanh lý đồ ăn thừa* (21/08/2019). https://tuoitre.vn/phunuonline/ung-dung-san-do-an-gia-re-co-the-tiep-tay-thanh-ly-do-an-thua-1101393558.htm
9. Dong, A. Y., Siddiq, A., Zhang, J. (2025), *Empirical Market Design in Surplus Food Marketplaces*, SSRN 5648812. Tóm tắt: https://anderson-review.ucla.edu/how-to-price-soon-to-expire-food-to-attract-the-most-merchants-and-consumers
10. Kinh tế Sài Gòn, *Ứng dụng "giải cứu" thực phẩm dư thừa từ nhà hàng, tiệm bánh* (24/04/2023). https://thesaigontimes.vn/ung-dung-giai-cuu-thuc-pham-du-thua-tu-nha-hang-tiem-banh/
11. Hyndman, R. J., Athanasopoulos, G. (2021), *Forecasting: Principles and Practice*, ấn bản 3, OTexts. https://otexts.com/fpp3/

Lưu ý khi đưa vào báo cáo chính thức: [5] là Wikipedia và [9] mới đọc qua bản tóm tắt; nên thay bằng báo cáo tác động của Too Good To Go và bài gốc trên SSRN. [11] là giáo trình mình dẫn từ hiểu biết chung, chưa mở lại để đối chiếu từng mục.
