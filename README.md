# IP_Web — สื่อการสอนแบบโต้ตอบ วิชาการประมวลผลภาพ

เว็บไซต์การเรียนแบบโต้ตอบสองภาษา (ไทย/อังกฤษ) สำหรับนักศึกษาปริญญาตรี วิชาการประมวลผลภาพ (สไลด์เดิม: 010257303 Advanced Image Processing)
ตำราหลัก Gonzalez & Woods, *Digital Image Processing*, 4th ed. (ใช้สัญลักษณ์ของเล่มนี้ทั้งเว็บ) · โค้ดตัวอย่าง Python + OpenCV

Interactive Thai/English teaching site for an image processing course: every picture on a page is processed live in the browser by the same rules as OpenCV, next to the line of Python that does the same.

## เนื้อหาที่มีแล้ว

| บท | หน้า |
|---|---|
| 1 Machine vision | `ch1_1_machine_vision` ระบบห้าส่วนบนสายพาน · `ch1_2_lighting` แสงสว่าง · `ch1_3_lens_sensor` เลนส์และเซนเซอร์ · `ch1_4_spectrum_tools` ช่วงคลื่นและเครื่องมือ |
| 2 พื้นฐานภาพดิจิทัล | `ch2_1_image_matrix` ภาพคือเมทริกซ์ · `ch2_2_sampling_quantization` · `ch2_3_image_types` ชนิดของภาพ · `ch2_4_pixel_relations` เพื่อนบ้าน ระยะทาง การคำนวณกับภาพ |
| 3 สีและเรขาคณิต | `ch3_1_color_models` RGB, HSV, CMY, YCrCb · `ch3_2_color_segmentation` cv.inRange · `ch3_3_affine` affine และ interpolation · `ch3_4_perspective` perspective |
| 4 ความสว่างและ histogram | `ch4_1_point_operations` การแปลงค่าทีละจุด · `ch4_2_histogram` histogram · `ch4_3_equalization` histogram equalization · `ch4_4_clahe_matching` CLAHE และ histogram matching |
| 5 Thresholding | `ch5_1_global_threshold` · `ch5_2_otsu` วิธีวนซ้ำและ Otsu · `ch5_3_adaptive` adaptive threshold |
| 6 Convolution, noise, smoothing | `ch6_1_convolution` convolution ทีละขั้น · `ch6_2_noise` noise และ PSNR · `ch6_3_average_gaussian` ค่าเฉลี่ยและ Gaussian · `ch6_4_median_bilateral` median และ bilateral |
| 7 Sharpening, edges | `ch7_1_derivatives` อนุพันธ์ของภาพ · `ch7_2_laplacian` Laplacian และกับดัก uint8 · `ch7_3_unsharp` unsharp masking และ high-boost · `ch7_4_gradient_canny` Sobel และ Canny |
| 8 Frequency domain | `ch8_1_frequency` ความถี่ของภาพ · `ch8_2_dft2` DFT สองมิติ ขนาดและเฟส · `ch8_3_lowpass` ตัวกรองความถี่ต่ำ · `ch8_4_highpass` ความถี่สูงและ homomorphic |
| 9 Image restoration | `ch9_1_degradation` แบบจำลองความเสื่อม · `ch9_2_noise_filters` ตัวกรองเมื่อมีแต่ noise · `ch9_3_periodic_notch` noise เป็นคาบและ notch filter · `ch9_4_inverse_wiener` inverse, Wiener, CLS · `ch9_5_inpainting` inpainting |
| 10 Morphology | `ch10_1_erode_dilate` erosion และ dilation · `ch10_2_open_close` opening และ closing · `ch10_3_algorithms` hit-or-miss ขอบ รู โครงร่าง · `ch10_4_reconstruction` reconstruction · `ch10_5_grayscale` morphology บนภาพเทา |
| 11 Segmentation | `ch11_1_hough` Hough เส้นตรงและวงกลม · `ch11_2_region_growing` region growing และ flood fill · `ch11_3_watershed` distance transform และ watershed · `ch11_4_kmeans` k-means และ superpixel |

บทอื่นจะเพิ่มทีละบท (แผนที่การเรียนใน `index.html` แสดงเป็น "ตามแผน")

ทุกหน้า: ภาพจำลองแยกทีละโจทย์ (ตั้งแต่บทที่ 6: สไลด์ประกอบเนื้อเรื่อง และโปรแกรม Python + OpenCV ทีละบล็อกพร้อมภาพหลังแต่ละบล็อก) (หลายภาพเป็นสามมิติ หมุนได้) · แว่นขยายค่าพิกเซล · ลองตอบก่อน แล้วเปิดเฉลยทีละขั้นด้วยปุ่ม ภาพจำลองเปลี่ยนตามขั้นที่เปิด · โค้ด OpenCV ที่เปลี่ยนตามค่าที่ตั้ง · ใช้ภาพของตัวเองได้ (ประมวลผลในเบราว์เซอร์เท่านั้น ไม่ส่งไปที่ใด)

ภาพทุกภาพสร้างด้วยโค้ด ไม่มีรูปจากตำราหรือสไลด์

## วิธีเปิด

- เสิร์ฟโฟลเดอร์นี้: `python3 -m http.server 8797` แล้วเปิด `http://localhost:8797/`
- ไม่มีขั้นตอน build ไม่มี framework · ครั้งแรกต้องต่ออินเทอร์เน็ตเพื่อโหลด KaTeX (cdnjs) และฟอนต์
- ภาพสามมิติวาดด้วย WebGL ของเว็บเอง (`assets/ip3d.js`)
- สองภาษา ธีม และความคืบหน้าเก็บใน `localStorage` คีย์ `ip-lang`, `ip-theme`, `ip-visited`

## โครงสร้าง

- `assets/ip.js` เครื่องประมวลผลภาพ (threshold, Otsu, adaptive, blur, median, morphology, connected components, HSV/YCrCb, resize, warpAffine/warpPerspective, …) ตามกฎของ OpenCV สำหรับภาพ 8 บิต ใช้ได้ทั้งในเบราว์เซอร์และใน deno
- `assets/ip3d.js` ตัววาดสามมิติ · `assets/ipw.js` มุมมองสองมิติ (ภาพก่อน/หลังพร้อมแว่นขยาย histogram กราฟ โค้ดสด)
- `assets/chN_M.js` ตัวเลขและภาพของหน้า N.M · `assets/shell.js`, `lesson.js`, `ip.css` กรอบของหน้า (สองภาษา ธีม เฉลยทีละขั้น)

## การทดสอบ

`tests.html` ตรวจตัวเลขของทุกหน้ากับการคำนวณด้วยมือและกฎของ OpenCV เปิดแล้วต้องขึ้น **ALL PASS** · ชุดเดียวกันรันด้วย deno ได้:

```
deno run --allow-read assets/run_tests.mjs
```
