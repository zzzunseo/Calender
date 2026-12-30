import { parseMods, applyMods } from "./foodMods.js";
// 자주 먹는 음식/프랜차이즈 메뉴의 대략적인 영양성분을 미리 담아둔 로컬 데이터베이스.
// API 호출 없이 즉시, 무료로 계산 가능. 값은 Claude의 학습 데이터 기반 추정치라
// 공식 수치와 약간 다를 수 있음. 여기 없는 음식만 AI(웹검색)나 직접입력으로 보완.
//
// unit: "gram" (100g 기준) | "count" (1개/1인분 등 기준, baseQty=1)

const SOJU = { "병":360, "잔":50, "페트":640 }, BEER = { "캔":500, "병":500, "잔|컵":500 }, SPIRIT = { "병":700, "잔|샷":40 }, MAK = { "병":750, "잔|사발|컵":200 };
export const FOOD_DB = [
  // ---- 기본 재료 (100g 기준) ----
  { cat:"기본재료", key:"닭가슴살", aliases:["닭가슴살","닭가슴"], unit:"gram", baseQty:100, protein:23, carbs:0, sugar:0, fat:1, kcal:110 },
  { cat:"기본재료", key:"닭다리살", aliases:["닭다리살","닭다리"], unit:"gram", baseQty:100, protein:19, carbs:0, sugar:0, fat:11, kcal:180 },
  { cat:"기본재료", key:"소고기 등심", aliases:["소고기 등심","소고기등심","등심"], unit:"gram", baseQty:100, protein:26, carbs:0, sugar:0, fat:18, kcal:260 },
  { cat:"기본재료", key:"돼지고기 삼겹살", aliases:["삼겹살","삼겹살 구이","삼겹살구이"], unit:"gram", baseQty:100, gramsPerServing:200, protein:17, carbs:0, sugar:0, fat:30, kcal:330 },
  { cat:"기본재료", key:"돼지고기 목살", aliases:["목살","목살구이"], unit:"gram", baseQty:100, gramsPerServing:200, protein:19, carbs:0, sugar:0, fat:22, kcal:270 },
  { cat:"기본재료", key:"연어", aliases:["연어"], unit:"gram", baseQty:100, protein:20, carbs:0, sugar:0, fat:13, kcal:200 },
  { cat:"기본재료", key:"흰살생선", aliases:["흰살생선","대구","동태"], unit:"gram", baseQty:100, protein:18, carbs:0, sugar:0, fat:1, kcal:85 },
  { cat:"기본재료", key:"새우", aliases:["새우"], unit:"gram", baseQty:100, protein:20, carbs:1, sugar:0, fat:1, kcal:95 },
  { cat:"기본재료", key:"두부", aliases:["두부"], unit:"gram", baseQty:100, protein:8, carbs:2, sugar:1, fat:4, kcal:80 },
  { cat:"기본재료", key:"그릭요거트", aliases:["그릭요거트","그릭 요거트"], unit:"gram", baseQty:100, protein:10, carbs:4, sugar:4, fat:0.5, kcal:60 },
  { cat:"기본재료", key:"고구마", aliases:["고구마"], unit:"gram", baseQty:100, protein:1.5, carbs:27, sugar:6, fat:0.2, kcal:110 },
  { cat:"기본재료", key:"감자", aliases:["감자"], unit:"gram", baseQty:100, protein:2, carbs:17, sugar:1, fat:0.1, kcal:80 },
  { cat:"기본재료", key:"현미밥", aliases:["현미밥"], unit:"count", baseQty:1, gramsPerUnit:210, protein:6, carbs:65, sugar:1, fat:1.5, kcal:300 },
  { cat:"기본재료", key:"흰쌀밥", aliases:["흰쌀밥","쌀밥","백미밥","밥"], unit:"count", baseQty:1, gramsPerUnit:210, protein:6, carbs:67, sugar:0, fat:1, kcal:300 },
  { cat:"기본재료", key:"오트밀", aliases:["오트밀","귀리"], unit:"gram", baseQty:100, protein:13, carbs:60, sugar:1, fat:7, kcal:370 },
  { cat:"기본재료", key:"바나나", aliases:["바나나"], unit:"count", baseQty:1, gramsPerServing:120, servingName:"1개(중·껍질 뺀 무게)", protein:1.3, carbs:27, sugar:14, fat:0.4, kcal:105 },
  { cat:"기본재료", key:"사과", aliases:["사과"], unit:"count", baseQty:1, gramsPerServing:250, servingName:"1개(중·껍질째)", protein:0.7, carbs:34.5, sugar:26, fat:0.4, kcal:130 },
  { cat:"기본재료", key:"아몬드", aliases:["아몬드"], unit:"gram", baseQty:100, protein:21, carbs:22, sugar:4, fat:50, kcal:580 },
  { cat:"기본재료", key:"닭안심", aliases:["닭안심"], unit:"gram", baseQty:100, protein:23, carbs:0, sugar:0, fat:1, kcal:105 },
  { cat:"기본재료", key:"고등어", aliases:["고등어"], unit:"gram", baseQty:100, protein:20, carbs:0, sugar:0, fat:12, kcal:190 },
  { cat:"기본재료", key:"참치캔", aliases:["참치캔","참치 캔"], unit:"count", baseQty:1, protein:20, carbs:0, sugar:0, fat:8, kcal:150 },
  { cat:"기본재료", key:"오징어", aliases:["오징어"], unit:"gram", baseQty:100, protein:18, carbs:1, sugar:0, fat:1, kcal:90 },
  { cat:"기본재료", key:"낙지", aliases:["낙지"], unit:"gram", baseQty:100, protein:16, carbs:1, sugar:0, fat:0.5, kcal:75 },
  { cat:"기본재료", key:"단백질두유", aliases:["단백질두유","고단백두유"], unit:"count", baseQty:1, gramsPerServing:200, protein:12, carbs:6, sugar:2, fat:4, kcal:105, liquidMl:200 },
  { cat:"기본재료", key:"견과류믹스", aliases:["견과류","견과류믹스","하루견과"], unit:"count", baseQty:1, gramsPerServing:30, protein:5, carbs:8, sugar:2, fat:14, kcal:180 },
  { cat:"기본재료", key:"방울토마토", aliases:["방울토마토","토마토"], unit:"gram", baseQty:100, protein:1, carbs:5, sugar:4, fat:0.2, kcal:25 },
  { cat:"기본재료", key:"샐러드", aliases:["샐러드"], unit:"count", baseQty:1, gramsPerServing:200, protein:3, carbs:10, sugar:5, fat:6, kcal:110 },
  { cat:"기본재료", key:"닭가슴살 샐러드", aliases:["닭가슴살 샐러드","닭가슴살샐러드"], unit:"count", baseQty:1, gramsPerServing:250, protein:26, carbs:12, sugar:6, fat:8, kcal:230 },
  { cat:"기본재료", key:"식빵", aliases:["식빵","식빵 1장","식빵(빵류)"], unit:"count", baseQty:1, gramsPerServing:35, protein:3.2, carbs:17, sugar:1.7, fat:1.2, kcal:92 },
  { cat:"기본재료", key:"베이글", aliases:["베이글","베이글 1개","베이글(빵류)","플레인베이글","베이글 플레인"], unit:"count", baseQty:1, protein:10, carbs:53, sugar:5, fat:2, kcal:270, gramsPerServing:100 },
  { cat:"기본재료", key:"통밀빵", aliases:["통밀빵"], unit:"count", baseQty:1, gramsPerServing:35, protein:4, carbs:17, sugar:2, fat:1.5, kcal:95 },
  { cat:"기본재료", key:"그래놀라", aliases:["그래놀라"], unit:"gram", baseQty:100, protein:10, carbs:60, sugar:20, fat:18, kcal:450 },
  { cat:"기본재료", key:"시리얼", aliases:["시리얼","콘푸로스트"], unit:"gram", baseQty:100, protein:6, carbs:84, sugar:25, fat:2, kcal:380 },
  { cat:"기본재료", key:"파스타", aliases:["파스타","스파게티"], unit:"count", baseQty:1, gramsPerServing:350, protein:18, carbs:80, sugar:8, fat:20, kcal:600 },
  { cat:"기본재료", key:"양파", aliases:["양파","양파 다진것"], unit:"gram", baseQty:100, protein:1.1, carbs:9, sugar:4.2, fat:0.1, kcal:40 },
  { cat:"기본재료", key:"마늘", aliases:["마늘","다진마늘","마늘쪽"], unit:"gram", baseQty:100, protein:6, carbs:33, sugar:1, fat:0.5, kcal:140 },
  { cat:"기본재료", key:"대파", aliases:["대파","파","쪽파"], unit:"gram", baseQty:100, protein:1.8, carbs:7, sugar:2, fat:0.2, kcal:32 },
  { cat:"기본재료", key:"생강", aliases:["생강","다진생강"], unit:"gram", baseQty:100, protein:1.8, carbs:18, sugar:1.7, fat:0.8, kcal:80 },
  { cat:"기본재료", key:"계란흰자", aliases:["계란흰자","달걀흰자","흰자"], unit:"gram", baseQty:100, protein:11, carbs:0.7, sugar:0.7, fat:0.2, kcal:52 },
  { cat:"기본재료", key:"삼치", aliases:["삼치"], unit:"gram", baseQty:100, protein:20, carbs:0, sugar:0, fat:8, kcal:155 },
  { cat:"기본재료", key:"명태", aliases:["명태","동태살"], unit:"gram", baseQty:100, protein:17, carbs:0, sugar:0, fat:0.7, kcal:80 },
  { cat:"기본재료", key:"병아리콩", aliases:["병아리콩","치커피"], unit:"gram", baseQty:100, protein:19, carbs:61, sugar:11, fat:6, kcal:360 },
  { cat:"기본재료", key:"렌틸콩", aliases:["렌틸콩","렌즈콩"], unit:"gram", baseQty:100, protein:25, carbs:60, sugar:2, fat:1, kcal:350 },
  { cat:"기본재료", key:"검은콩", aliases:["검은콩","서리태"], unit:"gram", baseQty:100, protein:34, carbs:30, sugar:7, fat:15, kcal:400 },
  { cat:"기본재료", key:"땅콩버터", aliases:["땅콩버터","피넛버터"], unit:"gram", baseQty:100, protein:25, carbs:20, sugar:9, fat:50, kcal:590 },
  { cat:"기본재료", key:"퀴노아", aliases:["퀴노아"], unit:"gram", baseQty:100, protein:14, carbs:64, sugar:6, fat:6, kcal:370 },
  { cat:"기본재료", key:"현미", aliases:["현미","생현미"], unit:"gram", baseQty:100, protein:7.5, carbs:76, sugar:1, fat:3, kcal:360 },
  { cat:"기본재료", key:"당면", aliases:["당면"], unit:"gram", baseQty:100, protein:0.2, carbs:87, sugar:0, fat:0.1, kcal:350 },
  { cat:"기본재료", key:"밀가루", aliases:["밀가루","부침가루"], unit:"gram", baseQty:100, protein:10, carbs:76, sugar:1, fat:1, kcal:360 },
  { cat:"기본재료", key:"옥수수", aliases:["옥수수","스위트콘"], unit:"gram", baseQty:100, protein:3.3, carbs:19, sugar:6, fat:1.2, kcal:90 },
  { cat:"기본재료", key:"단호박고구마", aliases:["밤고구마","호박고구마"], unit:"gram", baseQty:100, protein:1.5, carbs:30, sugar:9, fat:0.2, kcal:125 },
  { cat:"기본재료", key:"당근", aliases:["당근"], unit:"gram", baseQty:100, protein:0.9, carbs:10, sugar:5, fat:0.2, kcal:41 },
  { cat:"기본재료", key:"파프리카", aliases:["파프리카","피망"], unit:"gram", baseQty:100, protein:1, carbs:6, sugar:4, fat:0.3, kcal:26 },
  { cat:"기본재료", key:"애호박", aliases:["애호박","호박"], unit:"gram", baseQty:100, protein:1.2, carbs:3, sugar:2, fat:0.3, kcal:17 },
  { cat:"기본재료", key:"팽이버섯", aliases:["팽이버섯","팽이"], unit:"gram", baseQty:100, protein:2.7, carbs:8, sugar:0.2, fat:0.3, kcal:37 },
  { cat:"기본재료", key:"표고버섯", aliases:["표고버섯","표고"], unit:"gram", baseQty:100, protein:2.2, carbs:7, sugar:2, fat:0.5, kcal:34 },
  { cat:"기본재료", key:"새송이버섯", aliases:["새송이버섯","새송이"], unit:"gram", baseQty:100, protein:2.5, carbs:6, sugar:1.5, fat:0.4, kcal:33 },
  { cat:"기본재료", key:"부추", aliases:["부추"], unit:"gram", baseQty:100, protein:2.4, carbs:4, sugar:1, fat:0.5, kcal:27 },
  { cat:"기본재료", key:"미나리", aliases:["미나리"], unit:"gram", baseQty:100, protein:2, carbs:3, sugar:1, fat:0.3, kcal:20 },
  { cat:"기본재료", key:"청경채", aliases:["청경채"], unit:"gram", baseQty:100, protein:1.5, carbs:2, sugar:1, fat:0.2, kcal:13 },
  { cat:"기본재료", key:"배추", aliases:["배추","알배기배추"], unit:"gram", baseQty:100, protein:1.2, carbs:3, sugar:1.5, fat:0.2, kcal:16 },
  { cat:"기본재료", key:"무", aliases:["무","무우"], unit:"gram", baseQty:100, protein:0.9, carbs:4, sugar:2, fat:0.1, kcal:18 },
  { cat:"기본재료", key:"콩나물", aliases:["콩나물(생)","생콩나물"], unit:"gram", baseQty:100, protein:5, carbs:5, sugar:1, fat:1.5, kcal:45 },
  { cat:"기본재료", key:"아스파라거스", aliases:["아스파라거스"], unit:"gram", baseQty:100, protein:2.2, carbs:4, sugar:2, fat:0.1, kcal:20 },
  { cat:"기본재료", key:"케일", aliases:["케일"], unit:"gram", baseQty:100, protein:3.3, carbs:9, sugar:2, fat:0.7, kcal:49 },
  { cat:"기본재료", key:"셀러리", aliases:["셀러리"], unit:"gram", baseQty:100, protein:0.7, carbs:3, sugar:1.3, fat:0.2, kcal:14 },
  { cat:"기본재료", key:"꿀", aliases:["꿀"], unit:"gram", baseQty:100, protein:0.3, carbs:82, sugar:82, fat:0, kcal:304 },
  { cat:"기본재료", key:"단호박", aliases:["단호박"], unit:"gram", baseQty:100, protein:1.5, carbs:15, sugar:6, fat:0.2, kcal:65 },
  { cat:"기본재료", key:"브로콜리", aliases:["브로콜리"], unit:"gram", baseQty:100, protein:3, carbs:6, sugar:1.5, fat:0.4, kcal:34 },
  { cat:"기본재료", key:"아보카도", aliases:["아보카도"], unit:"count", baseQty:1, gramsPerServing:150, protein:2.7, carbs:12, sugar:1, fat:21, kcal:230 },

  // ---- 계란/유제품/보충제 (개당·스쿱당) ----
  { cat:"유제품·보충제", key:"삶은 계란", aliases:["삶은계란","삶은 계란","계란","달걀"], unit:"count", baseQty:1, protein:6.5, carbs:0.5, sugar:0.5, fat:5, kcal:70, gramsPerServing:50 },
  { cat:"유제품·보충제", key:"계란후라이", aliases:["계란후라이","계란 후라이","후라이"], unit:"count", baseQty:1, protein:6.5, carbs:0.5, sugar:0.3, fat:7, kcal:90, gramsPerServing:50 },
  { cat:"유제품·보충제", key:"우유", aliases:["우유"], unit:"gram", baseQty:200, protein:6.6, carbs:9.4, sugar:9.4, fat:6.8, kcal:130, liquidMl:200 },
  { cat:"유제품·보충제", key:"두유", aliases:["두유"], unit:"gram", baseQty:200, protein:7, carbs:9, sugar:6, fat:4, kcal:100, liquidMl:200 },
  { cat:"유제품·보충제", key:"프로틴쉐이크(WPI)", aliases:["프로틴","단백질쉐이크","웨이프로틴","쉐이크","프로틴쉐이크","프로틴 쉐이크"], unit:"count", baseQty:1, protein:24, carbs:3, sugar:1, fat:1, kcal:120, liquidMl:250, fixedLiquid:true },
  { cat:"유제품·보충제", key:"체다치즈", aliases:["치즈","체다치즈"], unit:"count", baseQty:1, protein:4, carbs:1, sugar:0.5, fat:6, kcal:70, gramsPerServing:20 },
  { cat:"유제품·보충제", key:"저지방우유", aliases:["저지방우유"], unit:"count", baseQty:1, protein:7, carbs:10, sugar:10, fat:2, kcal:90, gramsPerServing:200 },
  { cat:"유제품·보충제", key:"요거트", aliases:["요거트","플레인요거트"], unit:"count", baseQty:1, protein:5, carbs:12, sugar:11, fat:3, kcal:95, gramsPerServing:150 },
  { cat:"유제품·보충제", key:"모짜렐라치즈", aliases:["모짜렐라","모짜렐라치즈"], unit:"count", baseQty:1, protein:6, carbs:1, sugar:0.5, fat:6, kcal:80, gramsPerServing:25 },
  { cat:"유제품·보충제", key:"크림치즈", aliases:["크림치즈"], unit:"count", baseQty:1, protein:2, carbs:2, sugar:2, fat:10, kcal:100, gramsPerServing:30 },
  { cat:"유제품·보충제", key:"리코타치즈", aliases:["리코타치즈"], unit:"count", baseQty:1, protein:4, carbs:2, sugar:1, fat:5, kcal:70, gramsPerServing:50 },
  { cat:"유제품·보충제", key:"생크림", aliases:["생크림","휘핑크림"], unit:"count", baseQty:1, protein:1, carbs:3, sugar:3, fat:20, kcal:200, gramsPerServing:50 },
  { cat:"유제품·보충제", key:"연유", aliases:["연유"], unit:"count", baseQty:1, protein:2, carbs:17, sugar:17, fat:2, kcal:90, gramsPerServing:30 },
  { cat:"유제품·보충제", key:"BCAA", aliases:["BCAA","아미노산"], unit:"count", baseQty:1, protein:5, carbs:1, sugar:0, fat:0, kcal:25, gramsPerServing:10 },
  { cat:"유제품·보충제", key:"게이너", aliases:["게이너","웨이트게이너"], unit:"count", baseQty:1, protein:30, carbs:90, sugar:20, fat:6, kcal:550, gramsPerServing:150 },
  { cat:"유제품·보충제", key:"카제인프로틴", aliases:["카제인","카제인프로틴"], unit:"count", baseQty:1, protein:24, carbs:4, sugar:1, fat:1, kcal:125, gramsPerServing:35 },

  // ---- 한식 (1인분 기준) ----
  { cat:"한식", key:"제육볶음", aliases:["제육볶음"], unit:"count", baseQty:1, gramsPerServing:250, protein:25, carbs:20, sugar:8, fat:22, kcal:400 },
  { cat:"한식", key:"불고기", aliases:["불고기"], unit:"count", baseQty:1, gramsPerServing:250, protein:28, carbs:18, sugar:10, fat:20, kcal:380 },
  { cat:"한식", key:"김치찌개", aliases:["김치찌개"], unit:"count", baseQty:1, gramsPerServing:400, protein:15, carbs:10, sugar:3, fat:12, kcal:220 },
  { cat:"한식", key:"된장찌개", aliases:["된장찌개"], unit:"count", baseQty:1, gramsPerServing:400, protein:12, carbs:12, sugar:3, fat:8, kcal:180 },
  { cat:"한식", key:"순두부찌개", aliases:["순두부찌개"], unit:"count", baseQty:1, gramsPerServing:400, protein:14, carbs:10, sugar:3, fat:14, kcal:240 },
  { cat:"한식", key:"삼계탕", aliases:["삼계탕"], unit:"count", baseQty:1, gramsPerServing:1000, protein:75, carbs:40, sugar:2, fat:50, kcal:918 },
  { cat:"한식", key:"비빔밥", aliases:["비빔밥"], unit:"count", baseQty:1, gramsPerServing:450, protein:15, carbs:90, sugar:8, fat:14, kcal:560 },
  { cat:"한식", key:"김밥", aliases:["김밥"], unit:"count", baseQty:1, gramsPerServing:230, protein:8, carbs:55, sugar:4, fat:8, kcal:320 },
  { cat:"한식", key:"라면", aliases:["라면"], unit:"count", baseQty:1, gramsPerServing:550, protein:10, carbs:78, sugar:5, fat:16, kcal:500 },
  { cat:"한식", key:"짜장면", aliases:["짜장면"], unit:"count", baseQty:1, gramsPerServing:650, protein:20, carbs:115, sugar:12, fat:28, kcal:797 },
  { cat:"한식", key:"짬뽕", aliases:["짬뽕"], unit:"count", baseQty:1, gramsPerServing:800, protein:24, carbs:85, sugar:7, fat:26, kcal:670 },
  { cat:"한식", key:"돈까스", aliases:["돈까스","돈가스"], unit:"count", baseQty:1, gramsPerServing:300, protein:22, carbs:55, sugar:8, fat:30, kcal:650 },
  { cat:"한식", key:"냉면", aliases:["냉면"], unit:"count", baseQty:1, gramsPerServing:600, protein:12, carbs:80, sugar:15, fat:5, kcal:450 },
  { cat:"한식", key:"떡볶이", aliases:["떡볶이"], unit:"count", baseQty:1, gramsPerServing:300, protein:8, carbs:75, sugar:20, fat:6, kcal:400 },
  { cat:"한식", key:"순대", aliases:["순대"], unit:"count", baseQty:1, gramsPerServing:150, protein:12, carbs:25, sugar:2, fat:10, kcal:250 },
  { cat:"한식", key:"국밥", aliases:["국밥"], unit:"count", baseQty:1, gramsPerServing:700, protein:22, carbs:55, sugar:2, fat:14, kcal:450 },
  { cat:"한식", key:"설렁탕", aliases:["설렁탕"], unit:"count", baseQty:1, gramsPerServing:700, protein:25, carbs:50, sugar:1, fat:12, kcal:420 },
  { cat:"한식", key:"갈비탕", aliases:["갈비탕"], unit:"count", baseQty:1, servingName:"1그릇(3대·밥 제외)", gramsPerServing:740, protein:37, carbs:15, sugar:2, fat:33.5, kcal:520 },
  { cat:"한식", key:"부대찌개", aliases:["부대찌개"], unit:"count", baseQty:1, gramsPerServing:500, protein:20, carbs:35, sugar:6, fat:22, kcal:430 },
  // 뼈해장국 — 기본은 뼈 3조각 + 건더기 + 국물 다. 음식 탭에서 조각 수·국물 양을 고를 수 있다 (SPLIT 참고)
  { cat:"한식", key:"뼈해장국", aliases:["뼈해장국","뼈 해장국","해장국 뼈","뼈다귀해장국"], unit:"count", baseQty:1, gramsPerServing:790, servingName:"1그릇(뼈3)", protein:42, carbs:28, sugar:6, fat:36, kcal:610 },
  { cat:"한식", key:"감자탕", aliases:["감자탕","감자탕 1인분"], unit:"count", baseQty:1, servingName:"1인분(뼈3)", gramsPerServing:820, protein:42, carbs:36, sugar:6, fat:37, kcal:650 },
  { cat:"한식", key:"닭갈비", aliases:["닭갈비"], unit:"count", baseQty:1, gramsPerServing:300, protein:30, carbs:30, sugar:12, fat:18, kcal:400 },
  { cat:"한식", key:"찜닭", aliases:["찜닭"], unit:"count", baseQty:1, gramsPerServing:450, protein:35, carbs:45, sugar:18, fat:15, kcal:470 },
  { cat:"한식", key:"족발", aliases:["족발"], unit:"count", baseQty:1, gramsPerServing:200, protein:40, carbs:5, sugar:3, fat:30, kcal:460 },
  { cat:"한식", key:"보쌈", aliases:["보쌈"], unit:"count", baseQty:1, gramsPerServing:200, protein:35, carbs:3, sugar:1, fat:32, kcal:440 },
  { cat:"한식", key:"곱창", aliases:["곱창"], unit:"count", baseQty:1, gramsPerServing:200, protein:20, carbs:5, sugar:2, fat:35, kcal:420 },
  { cat:"한식", key:"마라탕", aliases:["마라탕"], unit:"count", baseQty:1, gramsPerServing:600, protein:25, carbs:40, sugar:5, fat:25, kcal:500 },
  { cat:"한식", key:"쌀국수", aliases:["쌀국수"], unit:"count", baseQty:1, gramsPerServing:600, protein:20, carbs:65, sugar:5, fat:8, kcal:420 },
  { cat:"한식", key:"우동", aliases:["우동","일식우동","우동(일식)","우동면","우동(면류)"], unit:"count", baseQty:1, gramsPerServing:550, protein:12, carbs:76, sugar:4, fat:5, kcal:400 },
  { cat:"한식", key:"칼국수", aliases:["칼국수"], unit:"count", baseQty:1, gramsPerServing:650, protein:15, carbs:75, sugar:3, fat:6, kcal:420 },
  { cat:"한식", key:"제육덮밥", aliases:["제육덮밥"], unit:"count", baseQty:1, gramsPerServing:450, protein:28, carbs:90, sugar:10, fat:22, kcal:680 },
  { cat:"한식", key:"치킨마요덮밥", aliases:["치킨마요"], unit:"count", baseQty:1, gramsPerServing:400, protein:22, carbs:95, sugar:10, fat:25, kcal:700 },
  { cat:"한식", key:"카레라이스", aliases:["카레","카레라이스"], unit:"count", baseQty:1, gramsPerServing:450, protein:14, carbs:95, sugar:8, fat:15, kcal:580 },
  { cat:"한식", key:"오므라이스", aliases:["오므라이스"], unit:"count", baseQty:1, gramsPerServing:400, protein:16, carbs:90, sugar:8, fat:20, kcal:620 },
  { cat:"한식", key:"볶음밥", aliases:["볶음밥"], unit:"count", baseQty:1, gramsPerServing:350, protein:12, carbs:85, sugar:4, fat:18, kcal:560 },
  { cat:"한식", key:"토스트", aliases:["토스트","길거리토스트"], unit:"count", baseQty:1, gramsPerServing:170, protein:12, carbs:45, sugar:10, fat:16, kcal:380 },
  { cat:"한식", key:"핫도그", aliases:["핫도그"], unit:"count", baseQty:1, gramsPerServing:120, protein:8, carbs:30, sugar:6, fat:16, kcal:300 },
  { cat:"한식", key:"어묵", aliases:["어묵","오뎅"], unit:"count", baseQty:1, gramsPerServing:40, protein:4, carbs:6, sugar:1, fat:1, kcal:50 },
  { cat:"한식", key:"튀김", aliases:["튀김"], unit:"count", baseQty:1, gramsPerServing:50, protein:3, carbs:15, sugar:1, fat:8, kcal:145 },

  // ---- 치킨 프랜차이즈 (1마리 기준) ----
  // ---- bhc (계열별 분류 · 1마리 기준) ----
  // 부위별 100g 항목을 쓸 때 어느 계열을 고를지 이름에 적어뒀다.
  // 후라이드계는 소스가 없어 당류가 거의 0, 시즈닝계는 가루 지방이 더해져 지방이 가장 높고,
  // 양념·간장계는 소스에서 당류가 크게 올라간다.
  { cat:"치킨", key:"bhc 후라이드 [후라이드계]", aliases:["bhc 후라이드","bhc후라이드"], brand:"bhc", unit:"count", baseQty:1, protein:130, carbs:60, sugar:3, fat:95, kcal:1700 },
  { cat:"치킨", key:"bhc 핫후라이드 [후라이드계]", aliases:["핫후라이드","bhc 핫후라이드"], brand:"bhc", unit:"count", baseQty:1, protein:128, carbs:65, sugar:5, fat:97, kcal:1745 },
  { cat:"치킨", key:"bhc 뿌링클 [시즈닝계]", aliases:["뿌링클"], brand:"bhc", unit:"count", baseQty:1, protein:115, carbs:130, sugar:45, fat:130, kcal:2200 },
  { cat:"치킨", key:"bhc 포테킹 [시즈닝계]", aliases:["포테킹"], brand:"bhc", unit:"count", baseQty:1, protein:112, carbs:140, sugar:30, fat:132, kcal:2200 },
  { cat:"치킨", key:"bhc 치바고 [시즈닝계]", aliases:["치바고"], brand:"bhc", unit:"count", baseQty:1, protein:118, carbs:120, sugar:35, fat:125, kcal:2080 },
  { cat:"치킨", key:"bhc 맛초킹 [간장계]", aliases:["맛초킹"], brand:"bhc", unit:"count", baseQty:1, protein:128, carbs:150, sugar:70, fat:120, kcal:2180 },
  { cat:"치킨", key:"bhc 골드킹 [간장계]", aliases:["골드킹"], brand:"bhc", unit:"count", baseQty:1, protein:124, carbs:135, sugar:58, fat:110, kcal:2030 },
  { cat:"치킨", key:"bhc 양념치킨 [양념계]", aliases:["bhc 양념","bhc 양념치킨"], brand:"bhc", unit:"count", baseQty:1, protein:118, carbs:150, sugar:72, fat:105, kcal:2020 },
  { cat:"치킨", key:"bhc 마라칸 [양념계]", aliases:["마라칸"], brand:"bhc", unit:"count", baseQty:1, protein:120, carbs:125, sugar:40, fat:118, kcal:2040 },
  { cat:"치킨", key:"bhc 뿌링클 순살 [시즈닝계]", aliases:["뿌링클 순살"], brand:"bhc", unit:"count", baseQty:1, protein:33, carbs:38, sugar:13, fat:37, kcal:617, gramsPerServing:200 },
  { cat:"치킨", key:"bhc 맛초킹 순살 [간장계]", aliases:["맛초킹 순살"], brand:"bhc", unit:"count", baseQty:1, protein:37, carbs:44, sugar:20, fat:34, kcal:630, gramsPerServing:200 },
  { cat:"치킨", key:"후라이드치킨", aliases:["후라이드치킨","치킨","후라이드"], unit:"count", baseQty:1, protein:125, carbs:60, sugar:3, fat:95, kcal:1750 },
  { cat:"치킨", key:"양념치킨", aliases:["양념치킨","양념"], unit:"count", baseQty:1, protein:118, carbs:140, sugar:60, fat:100, kcal:2100 },
  { cat:"치킨", key:"간장치킨(일반)", aliases:["간장치킨 한마리"], unit:"count", baseQty:1, protein:120, carbs:110, sugar:45, fat:95, kcal:1900 },
  { cat:"치킨", key:"교촌 허니콤보", aliases:["허니콤보"], brand:"교촌", unit:"count", baseQty:1, protein:120, carbs:160, sugar:80, fat:110, kcal:2300 },
  { cat:"치킨", key:"교촌 레드콤보", aliases:["레드콤보"], brand:"교촌", unit:"count", baseQty:1, protein:118, carbs:140, sugar:40, fat:115, kcal:2250 },
  { cat:"치킨", key:"교촌 오리지날", aliases:["교촌 오리지날","교촌오리지날"], brand:"교촌", unit:"count", baseQty:1, protein:130, carbs:65, sugar:3, fat:95, kcal:1720 },
  { cat:"치킨", key:"BBQ 황금올리브", aliases:["황금올리브"], brand:"BBQ", unit:"count", baseQty:1, protein:130, carbs:90, sugar:5, fat:100, kcal:1900 },
  { cat:"치킨", key:"BBQ 자메이카 통다리", aliases:["자메이카"], brand:"BBQ", unit:"count", baseQty:1, protein:110, carbs:100, sugar:60, fat:90, kcal:1850 },
  { cat:"치킨", key:"BBQ 양념치킨", aliases:["BBQ 양념치킨"], brand:"BBQ", unit:"count", baseQty:1, protein:120, carbs:150, sugar:70, fat:105, kcal:2150 },
  { cat:"치킨", key:"굽네 고추바사삭", aliases:["고추바사삭"], brand:"굽네", unit:"count", baseQty:1, protein:125, carbs:60, sugar:8, fat:90, kcal:1650 },
  { cat:"치킨", key:"굽네 볼카노", aliases:["볼카노"], brand:"굽네", unit:"count", baseQty:1, protein:120, carbs:90, sugar:40, fat:95, kcal:1800 },
  // ---- 노랑통닭 ----
  // 뼈닭 한 마리 조리 전 1,151~1,250g(12호) · 순살 한 마리 800g (공식 표기).
  // 염지를 안 하고 가마솥에 튀기며 절단을 잘게 해서 튀김옷 비중이 다른 브랜드보다 높다.
  { cat:"치킨", key:"노랑통닭 후라이드 [후라이드계]", aliases:["노랑통닭","노랑통닭 후라이드"], brand:"노랑통닭", unit:"count", baseQty:1, protein:128, carbs:55, sugar:3, fat:95, kcal:1700, gramsPerServing:700 },
  { cat:"치킨", key:"노랑통닭 양념치킨 [양념계]", aliases:["노랑통닭 양념"], brand:"노랑통닭", unit:"count", baseQty:1, protein:120, carbs:145, sugar:68, fat:102, kcal:2050, gramsPerServing:760 },
  { cat:"치킨", key:"노랑통닭 깐풍치킨 [간장계]", aliases:["노랑통닭 깐풍","깐풍치킨"], brand:"노랑통닭", unit:"count", baseQty:1, protein:122, carbs:130, sugar:52, fat:100, kcal:1950, gramsPerServing:750 },

  // 3종세트 = 후라이드 + 양념 + 깐풍을 한 마리 분량에 나눠 담은 것
  { cat:"치킨", key:"노랑통닭 3종세트(뼈)", aliases:["노랑 3종","노랑통닭 3종세트","3종세트"], brand:"노랑통닭", unit:"count", baseQty:1, protein:123, carbs:110, sugar:41, fat:99, kcal:1900, gramsPerServing:735 },
  { cat:"치킨", key:"노랑통닭 3종세트(순살)", aliases:["노랑 순살 3종","순살 3종세트"], brand:"노랑통닭", unit:"count", baseQty:1, protein:140, carbs:105, sugar:40, fat:88, kcal:1780, gramsPerServing:640 },

  // 반반 = 두 가지를 절반씩. 공식 조합은 후라이드-양념 / 후라이드-깐풍 / 양념-깐풍 셋
  { cat:"치킨", key:"노랑통닭 반반(후라이드+양념)", aliases:["노랑 반반","후라이드 양념 반반"], brand:"노랑통닭", unit:"count", baseQty:1, protein:124, carbs:100, sugar:36, fat:99, kcal:1875, gramsPerServing:730 },
  { cat:"치킨", key:"노랑통닭 반반(후라이드+깐풍)", aliases:["후라이드 깐풍 반반"], brand:"노랑통닭", unit:"count", baseQty:1, protein:125, carbs:93, sugar:28, fat:98, kcal:1825, gramsPerServing:725 },
  { cat:"치킨", key:"노랑통닭 반반(양념+깐풍)", aliases:["양념 깐풍 반반"], brand:"노랑통닭", unit:"count", baseQty:1, protein:121, carbs:138, sugar:60, fat:101, kcal:2000, gramsPerServing:755 },
  { cat:"치킨", key:"푸라닭 블랙알리오", aliases:["블랙알리오","푸라닭"], brand:"푸라닭", unit:"count", baseQty:1, protein:120, carbs:80, sugar:25, fat:100, kcal:1850 },
  { cat:"치킨", key:"60계 간장치킨", aliases:["60계"], brand:"60계", unit:"count", baseQty:1, protein:122, carbs:100, sugar:45, fat:100, kcal:1950 },
  { cat:"치킨", key:"처갓집 슈프림양념", aliases:["처갓집","슈프림양념"], brand:"처갓집", unit:"count", baseQty:1, protein:118, carbs:145, sugar:65, fat:105, kcal:2100 },
  // 또래오래 단짠 — 공식 영양성분 미공개. 사용자 기록(단짠 300g 712kcal · 고추단짠 100g 279kcal)과
  // 다른 브랜드 간장·양념 계열과 같은 기준(뼈 포함 1마리 약 780g, 1950~2100kcal)으로 맞췄다.
  { cat:"치킨", key:"또래오래 단짠치킨", aliases:["또래오래 단짠","또래오래단짠","단짠치킨","또래오래단짠치킨"], brand:"또래오래", unit:"count", baseQty:1, protein:139, carbs:160, sugar:73, fat:87, kcal:1980, gramsPerServing:780 },
  { cat:"치킨", key:"또래오래 단짠치킨 매운맛", aliases:["또래오래 맵단짠","맵단짠","매운단짠","단짠매운","또래오래 매운단짠","또래오래 고추단짠","고추단짠","단짠 매운맛"], brand:"또래오래", unit:"count", baseQty:1, protein:139, carbs:174, sugar:79, fat:87, kcal:2030, gramsPerServing:780 },

  // ---- 신전떡볶이 (필라이즈 등록값 기준) ----
  // 떡볶이 1인분 300g 542kcal(탄105·단8·지10). 당류는 필라이즈에 공개되지 않아 소스 비율로 추정.
  { cat:"분식", key:"신전 떡볶이", aliases:["신전떡볶이","신전 기본떡볶이","신전 떡볶이 1인분"], brand:"신전", unit:"count", baseQty:1, protein:8, carbs:105, sugar:20, fat:10, kcal:542, gramsPerServing:300 },
  // 모둠튀김(긴어묵3·만두3·어묵잡채2·김말이2): 필라이즈 1인분 150g 433kcal(탄40·단12·지25)
  { cat:"분식", key:"신전 모둠튀김", aliases:["신전 모둠튀김","신전모둠튀김","신전 모듬튀김","신전 튀김","모둠튀김 신전"], brand:"신전", unit:"count", baseQty:1, protein:12, carbs:40, sugar:2, fat:25, kcal:433, gramsPerServing:150 },
  // 1인세트 = 떡볶이 1인분(300g 542kcal) + 모둠튀김(150g 433kcal)
  { cat:"분식", key:"신전 1인세트", aliases:["신전 1인세트","신전세트","신전떡볶이 1인세트"], brand:"신전", unit:"count", baseQty:1, protein:20, carbs:145, sugar:22, fat:35, kcal:975, gramsPerServing:450 },

  // ---- 봉구스밥버거 (1개 기준) ----
  // 공식 영양성분 미공개. FatSecret 등록값(햄치즈 323g 698kcal · 닭갈비 265g 524kcal · 치킨마요 100g 231 ·
  // 제육 100g 198 · 기본 100g 189kcal)으로 열량을 맞추고, 밥 위주 구성에 맞춰 탄단지를 나눴다.
  { cat:"분식", key:"봉구스 햄치즈밥버거", aliases:["햄치즈밥버거","봉구스 햄치즈"], brand:"봉구스", unit:"count", baseQty:1, protein:22, carbs:88, sugar:7, fat:29, kcal:700, gramsPerServing:323 },
  { cat:"분식", key:"봉구스밥버거", aliases:["봉구스 오리지널","오리지널 밥버거","봉구스"], brand:"봉구스", unit:"count", baseQty:1, protein:13, carbs:85, sugar:6, fat:15, kcal:530, gramsPerServing:280 },
  { cat:"분식", key:"봉구스 치킨마요밥버거", aliases:["치킨마요밥버거","봉구스 치킨마요"], brand:"봉구스", unit:"count", baseQty:1, protein:22, carbs:88, sugar:9, fat:28, kcal:690, gramsPerServing:300 },
  { cat:"분식", key:"봉구스 제육밥버거", aliases:["제육밥버거","봉구스 제육"], brand:"봉구스", unit:"count", baseQty:1, protein:22, carbs:85, sugar:10, fat:18, kcal:590, gramsPerServing:300 },
  { cat:"분식", key:"봉구스 닭갈비밥버거", aliases:["닭갈비밥버거","봉구스 닭갈비"], brand:"봉구스", unit:"count", baseQty:1, protein:21, carbs:76, sugar:10, fat:15, kcal:520, gramsPerServing:265 },

  // ---- 호식이두마리치킨 (1마리 기준 · 주문 1건은 2마리) ----
  // 공개 영양성분은 100g 기준으로만 나와 있어(간장 327 / 후라이드 308 / 양념 248~286 kcal)
  // 1마리 가식부 약 550g으로 환산했다. 매장·닭 크기에 따라 편차가 있다.
  { cat:"치킨", key:"호식이 간장치킨", aliases:["호식이 간장","호식이간장치킨"], brand:"호식이", unit:"count", baseQty:1, protein:121, carbs:121, sugar:50, fat:94, kcal:1800, gramsPerServing:780 },
  { cat:"치킨", key:"호식이 양념치킨", aliases:["호식이 양념","호식이양념치킨"], brand:"호식이", unit:"count", baseQty:1, protein:105, carbs:138, sugar:55, fat:66, kcal:1540, gramsPerServing:780 },
  { cat:"치킨", key:"호식이 후라이드", aliases:["호식이 후라이드","호식이후라이드"], brand:"호식이", unit:"count", baseQty:1, protein:138, carbs:55, sugar:3, fat:99, kcal:1650, gramsPerServing:780 },

  // 순살은 뼈가 없어 같은 무게에서 살코기 비율이 높다. 1인분 150g 기준.
  { cat:"치킨", key:"호식이 간장치킨 순살", aliases:["호식이 간장 순살","간장 순살"], brand:"호식이", unit:"count", baseQty:1, protein:33, carbs:33, sugar:14, fat:26, kcal:490, gramsPerServing:150 },
  { cat:"치킨", key:"호식이 양념치킨 순살", aliases:["호식이 양념 순살","양념 순살"], brand:"호식이", unit:"count", baseQty:1, protein:29, carbs:38, sugar:15, fat:18, kcal:420, gramsPerServing:150 },
  { cat:"치킨", key:"호식이 후라이드 순살", aliases:["호식이 후라이드 순살","후라이드 순살"], brand:"호식이", unit:"count", baseQty:1, protein:38, carbs:15, sugar:1, fat:27, kcal:450, gramsPerServing:150 },

  // ---- 치킨 부위별 (1조각) ----
  // 한 마리를 조각 수로 나눠 계산하면 부위 차이가 통째로 뭉개진다.
  // 가슴살은 지방이 적고(생 100g당 1g) 다리·날개는 껍질 비율이 높아 11g까지 올라가서,
  // 같은 무게를 먹어도 실제 칼로리가 크게 달라진다.
  // 아래는 [부위 살코기 + 튀김옷·흡유 + 소스]를 따로 더해 조각 단위로 만든 값이다.
  { cat:"치킨", key:"후라이드 가슴살 1조각", aliases:["치킨 가슴살","후라이드 가슴","치킨가슴살 조각"], unit:"count", baseQty:1, protein:12, carbs:8, sugar:0, fat:10, kcal:170, gramsPerServing:70 },
  { cat:"치킨", key:"후라이드 다리 1조각", aliases:["치킨 다리","후라이드 다리","닭다리 조각"], unit:"count", baseQty:1, protein:8, carbs:5, sugar:0, fat:9, kcal:134, gramsPerServing:50 },
  { cat:"치킨", key:"후라이드 날개 1조각", aliases:["치킨 날개","후라이드 날개","닭날개 조각","봉"], unit:"count", baseQty:1, protein:4, carbs:4, sugar:0, fat:6.5, kcal:95, gramsPerServing:30 },

  { cat:"치킨", key:"간장치킨 가슴살 1조각", aliases:["간장 가슴살","간장치킨 가슴"], unit:"count", baseQty:1, protein:12, carbs:12, sugar:3, fat:10, kcal:186, gramsPerServing:80 },
  { cat:"치킨", key:"간장치킨 다리 1조각", aliases:["간장 다리","간장치킨 다리"], unit:"count", baseQty:1, protein:8, carbs:9, sugar:3, fat:9, kcal:150, gramsPerServing:60 },
  { cat:"치킨", key:"간장치킨 날개 1조각", aliases:["간장 날개","간장치킨 날개"], unit:"count", baseQty:1, protein:4, carbs:7, sugar:2.5, fat:6.5, kcal:108, gramsPerServing:38 },

  { cat:"치킨", key:"양념치킨 가슴살 1조각", aliases:["양념 가슴살","양념치킨 가슴"], unit:"count", baseQty:1, protein:12, carbs:15, sugar:5.5, fat:10, kcal:198, gramsPerServing:85 },
  { cat:"치킨", key:"양념치킨 다리 1조각", aliases:["양념 다리","양념치킨 다리"], unit:"count", baseQty:1, protein:8, carbs:12, sugar:5.5, fat:9, kcal:162, gramsPerServing:65 },
  { cat:"치킨", key:"양념치킨 날개 1조각", aliases:["양념 날개","양념치킨 날개"], unit:"count", baseQty:1, protein:4, carbs:9, sugar:4, fat:6.5, kcal:117, gramsPerServing:42 },

  // 껍질을 벗기고 살코기만 먹는 경우 — 지방이 크게 줄어 따로 둔다
  { cat:"치킨", key:"치킨 가슴살 살코기만 1조각", aliases:["치킨 가슴살 껍질제거","껍질 벗긴 치킨 가슴살"], unit:"count", baseQty:1, protein:11, carbs:1, sugar:0, fat:2, kcal:66, gramsPerServing:48 },

  // ---- 치킨 부위별 100g (저울로 재서 넣을 때 · 브랜드 무관) ----
  // 조각 크기는 매장마다 다르지만 "부위별 100g당 조성"은 거의 일정하다.
  // 그래서 조각 수로 어림잡는 대신 먹은 무게를 직접 재는 쪽이 훨씬 정확하다.
  // 뼈는 가식부가 아니므로, 뼈 있는 부위는 [먹기 전 무게 - 먹고 남은 뼈 무게]로 재야 한다.
  { cat:"치킨", key:"후라이드 가슴살(튀김옷 포함)", aliases:["치킨 가슴살 g","후라이드 가슴살 무게"], unit:"gram", baseQty:100, protein:17, carbs:11, sugar:0, fat:14, kcal:238 },
  { cat:"치킨", key:"후라이드 다리살(튀김옷 포함)", aliases:["치킨 다리살 g","후라이드 다리 무게"], unit:"gram", baseQty:100, protein:16, carbs:10, sugar:0, fat:18, kcal:266 },
  { cat:"치킨", key:"후라이드 날개(튀김옷 포함)", aliases:["치킨 날개 g","후라이드 날개 무게"], unit:"gram", baseQty:100, protein:13, carbs:13, sugar:0, fat:21.5, kcal:298 },

  { cat:"치킨", key:"간장치킨 가슴살 100g", aliases:["간장 가슴살 g"], unit:"gram", baseQty:100, protein:15, carbs:15, sugar:3.8, fat:12.5, kcal:233 },
  { cat:"치킨", key:"간장치킨 다리살 100g", aliases:["간장 다리살 g"], unit:"gram", baseQty:100, protein:13, carbs:15, sugar:5, fat:15, kcal:247 },
  { cat:"치킨", key:"간장치킨 날개 100g", aliases:["간장 날개 g"], unit:"gram", baseQty:100, protein:10.5, carbs:18, sugar:6.5, fat:17, kcal:267 },

  { cat:"치킨", key:"양념치킨 가슴살 100g", aliases:["양념 가슴살 g"], unit:"gram", baseQty:100, protein:14, carbs:17.5, sugar:6.5, fat:12, kcal:234 },
  { cat:"치킨", key:"양념치킨 다리살 100g", aliases:["양념 다리살 g"], unit:"gram", baseQty:100, protein:12, carbs:18.5, sugar:8.5, fat:14, kcal:248 },
  { cat:"치킨", key:"양념치킨 날개 100g", aliases:["양념 날개 g"], unit:"gram", baseQty:100, protein:9.5, carbs:21.5, sugar:9.5, fat:15.5, kcal:264 },

  // 껍질·튀김옷을 벗기고 속살만 먹을 때 — 지방이 크게 줄어 따로 둔다
  { cat:"치킨", key:"치킨 가슴살 속살만 100g", aliases:["치킨 가슴 속살","튀김옷 벗긴 가슴살"], unit:"gram", baseQty:100, protein:23, carbs:2, sugar:0, fat:4, kcal:136 },
  { cat:"치킨", key:"치킨 다리살 속살만 100g", aliases:["치킨 다리 속살","튀김옷 벗긴 다리살"], unit:"gram", baseQty:100, protein:20, carbs:2, sugar:0, fat:11, kcal:187 },

  // 순살은 뼈가 없어 잰 무게가 곧 가식부다
  { cat:"치킨", key:"순살치킨 100g(후라이드)", aliases:["순살 후라이드 g","순살치킨 무게"], unit:"gram", baseQty:100, protein:25, carbs:10, sugar:1, fat:18, kcal:302 },
  { cat:"치킨", key:"순살치킨 100g(간장)", aliases:["순살 간장 g"], unit:"gram", baseQty:100, protein:22, carbs:22, sugar:9, fat:17, kcal:329 },
  { cat:"치킨", key:"순살치킨 100g(양념)", aliases:["순살 양념 g"], unit:"gram", baseQty:100, protein:19, carbs:25, sugar:10, fat:12, kcal:284 },
  { cat:"치킨", key:"깐풍치킨 가슴살 100g", aliases:["깐풍 가슴살 g"], unit:"gram", baseQty:100, protein:15, carbs:14, sugar:3, fat:13, kcal:233 },
  { cat:"치킨", key:"깐풍치킨 다리살 100g", aliases:["깐풍 다리살 g"], unit:"gram", baseQty:100, protein:13, carbs:14, sugar:3.5, fat:16, kcal:252 },
  { cat:"치킨", key:"시즈닝치킨 가슴살 100g", aliases:["뿌링클 가슴살 g","시즈닝 가슴살"], unit:"gram", baseQty:100, protein:15, carbs:17, sugar:6, fat:17, kcal:281 },
  { cat:"치킨", key:"시즈닝치킨 다리살 100g", aliases:["뿌링클 다리살 g","시즈닝 다리살"], unit:"gram", baseQty:100, protein:13, carbs:17, sugar:6, fat:21, kcal:309 },
  { cat:"치킨", key:"네네 스노윙치킨", aliases:["스노윙","네네치킨"], brand:"네네", unit:"count", baseQty:1, protein:115, carbs:110, sugar:35, fat:120, kcal:2050 },
  { cat:"치킨", key:"지코바 양념치킨", aliases:["지코바"], brand:"지코바", unit:"count", baseQty:1, protein:110, carbs:90, sugar:45, fat:80, kcal:1600 },
  { cat:"치킨", key:"맘스터치 간장치킨", aliases:["간장치킨"], brand:"맘스터치", unit:"count", baseQty:1, protein:115, carbs:100, sugar:45, fat:95, kcal:1850 },
  { cat:"치킨", key:"애슐리 오리지널 통살치킨", aliases:["애슐리 통살치킨","애슐리 오리지널 통살 치킨","애슐리 통살 치킨","애슐리 치킨","애슐리치킨","통살치킨"], brand:"애슐리", unit:"gram", baseQty:100, gramsPerServing:200, protein:12, carbs:9, sugar:1, fat:14, kcal:210 },
  { cat:"치킨", key:"마늘간장 닭강정(냉동)", aliases:["마늘간장 닭강정","마늘간장닭강정","냉동 닭강정","냉동닭강정","간장 닭강정","간장닭강정"], unit:"gram", baseQty:100, gramsPerServing:200, protein:12, carbs:29, sugar:11, fat:13, kcal:280 },
  { cat:"치킨", key:"닭강정", aliases:["닭강정"], unit:"count", baseQty:1, gramsPerServing:350, protein:45, carbs:70, sugar:35, fat:40, kcal:850 },

  // ---- 버거 프랜차이즈 (1개 기준) ----
  { cat:"버거", key:"맥도날드 빅맥", aliases:["빅맥"], brand:"맥도날드", unit:"count", baseQty:1, gramsPerServing:223, protein:27, carbs:51, sugar:8, fat:30, kcal:582 },
  { cat:"버거", key:"맥도날드 상하이버거", aliases:["상하이버거"], brand:"맥도날드", unit:"count", baseQty:1, gramsPerServing:190, protein:20, carbs:42, sugar:6, fat:24, kcal:480 },
  { cat:"버거", key:"맥도날드 맥치킨", aliases:["맥치킨"], brand:"맥도날드", unit:"count", baseQty:1, gramsPerServing:163, protein:15, carbs:40, sugar:5, fat:17, kcal:376 },
  { cat:"버거", key:"맥도날드 쿼터파운더", aliases:["쿼터파운더"], brand:"맥도날드", unit:"count", baseQty:1, gramsPerServing:210, protein:30, carbs:40, sugar:9, fat:28, kcal:520 },
  { cat:"버거", key:"롯데리아 불고기버거", aliases:["롯데리아 불고기버거"], brand:"롯데리아", unit:"count", baseQty:1, gramsPerServing:188, protein:20, carbs:50, sugar:10, fat:22, kcal:476 },
  { cat:"버거", key:"롯데리아 새우버거", aliases:["새우버거"], brand:"롯데리아", unit:"count", baseQty:1, gramsPerServing:179, protein:15, carbs:46, sugar:7, fat:26, kcal:473 },
  { cat:"버거", key:"맘스터치 싸이버거", aliases:["싸이버거"], brand:"맘스터치", unit:"count", baseQty:1, gramsPerServing:230, protein:28, carbs:60, sugar:8, fat:27, kcal:594 },
  { cat:"버거", key:"맘스터치 딥치즈버거", aliases:["딥치즈버거"], brand:"맘스터치", unit:"count", baseQty:1, gramsPerServing:259, protein:28, carbs:54, sugar:8, fat:24, kcal:544 },
  { cat:"버거", key:"맘스터치 화이트갈릭버거", aliases:["화이트갈릭"], brand:"맘스터치", unit:"count", baseQty:1, gramsPerServing:298, protein:30, carbs:62, sugar:9, fat:30, kcal:638 },
  { cat:"버거", key:"버거킹 와퍼", aliases:["와퍼"], brand:"버거킹", unit:"count", baseQty:1, gramsPerServing:278, protein:29, carbs:48, sugar:11, fat:34, kcal:619 },
  { cat:"버거", key:"버거킹 콰트로치즈와퍼", aliases:["콰트로치즈"], brand:"버거킹", unit:"count", baseQty:1, gramsPerServing:336, protein:38, carbs:50, sugar:10, fat:58, kcal:880 },
  { cat:"버거", key:"맥도날드 1955버거", aliases:["1955버거","1955"], brand:"맥도날드", unit:"count", baseQty:1, gramsPerServing:258, protein:29, carbs:45, sugar:9, fat:30, kcal:570 },
  { cat:"버거", key:"맥도날드 베이컨토마토디럭스", aliases:["베토디","베이컨토마토디럭스"], brand:"맥도날드", unit:"count", baseQty:1, gramsPerServing:242, protein:25, carbs:45, sugar:9, fat:29, kcal:545 },
  { cat:"버거", key:"KFC 징거버거", aliases:["징거버거"], brand:"KFC", unit:"count", baseQty:1, gramsPerServing:203, protein:28, carbs:45, sugar:6, fat:29, kcal:553 },
  { cat:"버거", key:"KFC 핫크리스피치킨", aliases:["핫크리스피"], brand:"KFC", unit:"count", baseQty:1, gramsPerServing:130, protein:19, carbs:12, sugar:1, fat:18, kcal:290 },
  { cat:"버거", key:"노브랜드버거 NBB오리지널", aliases:["노브랜드버거","NBB"], brand:"노브랜드버거", unit:"count", baseQty:1, gramsPerServing:189, protein:20, carbs:42, sugar:8, fat:21, kcal:437 },
  { cat:"버거", key:"쉑쉑 쉑버거", aliases:["쉑버거","쉑쉑버거"], brand:"쉑쉑", unit:"count", baseQty:1, gramsPerServing:220, protein:29, carbs:35, sugar:8, fat:32, kcal:550 },
  { cat:"버거", key:"감자튀김", aliases:["감자튀김","후렌치후라이","프렌치프라이"], unit:"count", baseQty:1, gramsPerServing:114, protein:4, carbs:44, sugar:0, fat:17, kcal:340 },
  { cat:"버거", key:"치킨너겟", aliases:["너겟","치킨너겟"], unit:"count", baseQty:1, gramsPerServing:17, protein:3, carbs:3, sugar:0, fat:3, kcal:48 },

  // ---- 버거 추가 (단백질 위주) ----
  // 맥도날드
  { cat:"버거", key:"맥도날드 맥스파이시상하이", aliases:["맥스파이시","맥스파이시상하이"], brand:"맥도날드", unit:"count", baseQty:1, gramsPerServing:246, protein:27, carbs:48, sugar:7, fat:26, kcal:528 },
  { cat:"버거", key:"맥도날드 더블쿼터파운더", aliases:["더블쿼터파운더","더블쿼터"], brand:"맥도날드", unit:"count", baseQty:1, gramsPerServing:278, protein:48, carbs:42, sugar:9, fat:44, kcal:760 },
  { cat:"버거", key:"맥도날드 빅맥베이컨", aliases:["빅맥베이컨"], brand:"맥도날드", unit:"count", baseQty:1, gramsPerServing:240, protein:30, carbs:45, sugar:9, fat:33, kcal:600 },
  { cat:"버거", key:"맥도날드 더블불고기", aliases:["더블불고기"], brand:"맥도날드", unit:"count", baseQty:1, gramsPerServing:237, protein:24, carbs:54, sugar:16, fat:36, kcal:635 },
  { cat:"버거", key:"맥도날드 맥크리스피클래식", aliases:["맥크리스피","맥크리스피클래식"], brand:"맥도날드", unit:"count", baseQty:1, gramsPerServing:209, protein:28, carbs:52, sugar:8, fat:27, kcal:567 },
  { cat:"버거", key:"맥도날드 맥너겟", aliases:["맥너겟","치킨맥너겟"], brand:"맥도날드", unit:"count", baseQty:1, gramsPerServing:160, protein:25, carbs:26, sugar:0, fat:28, kcal:470 },

  // 버거킹
  { cat:"버거", key:"버거킹 통새우와퍼", aliases:["통새우와퍼"], brand:"버거킹", unit:"count", baseQty:1, gramsPerServing:328, protein:30, carbs:50, sugar:10, fat:42, kcal:700 },
  { cat:"버거", key:"버거킹 몬스터와퍼", aliases:["몬스터와퍼"], brand:"버거킹", unit:"count", baseQty:1, gramsPerServing:409, protein:50, carbs:62, sugar:12, fat:72, kcal:1100 },
  { cat:"버거", key:"버거킹 치즈와퍼", aliases:["치즈와퍼"], brand:"버거킹", unit:"count", baseQty:1, gramsPerServing:290, protein:30, carbs:46, sugar:10, fat:45, kcal:710 },
  { cat:"버거", key:"버거킹 더블와퍼", aliases:["더블와퍼"], brand:"버거킹", unit:"count", baseQty:1, gramsPerServing:360, protein:46, carbs:48, sugar:10, fat:52, kcal:850 },
  { cat:"버거", key:"버거킹 통닭다리버거", aliases:["통닭다리버거"], brand:"버거킹", unit:"count", baseQty:1, gramsPerServing:220, protein:26, carbs:48, sugar:7, fat:28, kcal:550 },
  { cat:"버거", key:"버거킹 치킨킹", aliases:["치킨킹"], brand:"버거킹", unit:"count", baseQty:1, gramsPerServing:240, protein:28, carbs:52, sugar:6, fat:30, kcal:600 },

  // 롯데리아
  { cat:"버거", key:"롯데리아 한우불고기", aliases:["한우불고기","한우불고기버거"], brand:"롯데리아", unit:"count", baseQty:1, gramsPerServing:263, protein:26, carbs:50, sugar:12, fat:30, kcal:572 },
  { cat:"버거", key:"롯데리아 더블한우불고기", aliases:["더블한우불고기"], brand:"롯데리아", unit:"count", baseQty:1, gramsPerServing:280, protein:38, carbs:47, sugar:12, fat:38, kcal:700 },
  { cat:"버거", key:"롯데리아 T렉스버거", aliases:["T렉스","티렉스버거","T렉스버거"], brand:"롯데리아", unit:"count", baseQty:1, gramsPerServing:213, protein:26, carbs:45, sugar:8, fat:20, kcal:465 },
  { cat:"버거", key:"롯데리아 치킨버거", aliases:["롯데리아 치킨버거","롯데리아치킨버거"], brand:"롯데리아", unit:"count", baseQty:1, gramsPerServing:141, protein:15, carbs:40, sugar:6, fat:15, kcal:355 },
  { cat:"버거", key:"롯데리아 모짜렐라인더버거", aliases:["모짜렐라인더버거","모짜렐라버거"], brand:"롯데리아", unit:"count", baseQty:1, gramsPerServing:223, protein:30, carbs:50, sugar:8, fat:42, kcal:699 },
  { cat:"버거", key:"롯데리아 왕돈까스버거", aliases:["왕돈까스버거"], brand:"롯데리아", unit:"count", baseQty:1, gramsPerServing:250, protein:24, carbs:55, sugar:8, fat:32, kcal:620 },

  // 맘스터치
  { cat:"버거", key:"맘스터치 휠렛버거", aliases:["휠렛버거","휠렛"], brand:"맘스터치", unit:"count", baseQty:1, gramsPerServing:248, protein:30, carbs:55, sugar:7, fat:27, kcal:586 },
  { cat:"버거", key:"맘스터치 더블싸이버거", aliases:["더블싸이버거","더블싸이"], brand:"맘스터치", unit:"count", baseQty:1, gramsPerServing:280, protein:38, carbs:47, sugar:6, fat:36, kcal:700 },
  { cat:"버거", key:"맘스터치 언빌리버블버거", aliases:["언빌리버블버거","언빌리버블"], brand:"맘스터치", unit:"count", baseQty:1, gramsPerServing:327, protein:38, carbs:58, sugar:9, fat:35, kcal:700 },
  { cat:"버거", key:"맘스터치 인크레더블버거", aliases:["인크레더블버거","인크레더블"], brand:"맘스터치", unit:"count", baseQty:1, gramsPerServing:280, protein:34, carbs:52, sugar:9, fat:38, kcal:700 },
  { cat:"버거", key:"맘스터치 치킨택오버버거", aliases:["택오버버거","치킨택오버"], brand:"맘스터치", unit:"count", baseQty:1, gramsPerServing:225, protein:26, carbs:48, sugar:7, fat:28, kcal:560 },
  // 맘스터치 추가 — 두잉랩 식단카메라 표기값(당류 포함). 쉬림프싸이·불고기는 필라이즈 값이고 당류는 비슷한 버거로 어림
  { cat:"버거", key:"맘스터치 쉬림프싸이버거", aliases:["쉬림프싸이버거","쉬림프 싸이버거","슈림프싸이버거","새우싸이버거","맘스터치 쉬림프싸이"], brand:"맘스터치", unit:"count", baseQty:1, servingName:"1개", gramsPerServing:232, protein:20, carbs:46, sugar:9, fat:32, kcal:552 },
  { cat:"버거", key:"맘스터치 불싸이버거", aliases:["불싸이버거","불싸이"], brand:"맘스터치", unit:"count", baseQty:1, servingName:"1개", gramsPerServing:230, protein:28, carbs:50, sugar:15, fat:25.7, kcal:543 },
  { cat:"버거", key:"맘스터치 후덕죽싸이버거", aliases:["후덕죽싸이버거","후덕죽 싸이버거","후덕죽싸이"], brand:"맘스터치", unit:"count", baseQty:1, servingName:"1개", gramsPerServing:285, protein:32, carbs:45, sugar:10, fat:29.7, kcal:575 },
  { cat:"버거", key:"맘스터치 내슈빌핫치킨버거", aliases:["내슈빌핫치킨버거","내슈빌 핫치킨버거","내슈빌버거","내슈빌"], brand:"맘스터치", unit:"count", baseQty:1, servingName:"1개", gramsPerServing:259, protein:31, carbs:45, sugar:10, fat:35, kcal:619 },
  { cat:"버거", key:"맘스터치 햄치즈휠렛버거", aliases:["햄치즈휠렛버거","햄치즈휠렛"], brand:"맘스터치", unit:"count", baseQty:1, servingName:"1개", gramsPerServing:276, protein:36, carbs:45, sugar:10, fat:32.6, kcal:617 },
  { cat:"버거", key:"맘스터치 새우불고기버거", aliases:["새우불고기버거","새불버거"], brand:"맘스터치", unit:"count", baseQty:1, servingName:"1개", gramsPerServing:252, protein:19, carbs:55, sugar:20, fat:33.9, kcal:601 },
  { cat:"버거", key:"맘스터치 시그니처불고기버거", aliases:["시그니처불고기버거","시그니처 불고기버거"], brand:"맘스터치", unit:"count", baseQty:1, servingName:"1개", gramsPerServing:241, protein:19, carbs:47.5, sugar:18, fat:33.7, kcal:569 },
  { cat:"버거", key:"맘스터치 디럭스불고기버거", aliases:["디럭스불고기버거","디럭스 불고기버거"], brand:"맘스터치", unit:"count", baseQty:1, servingName:"1개", gramsPerServing:236, protein:24, carbs:47.8, sugar:16, fat:36.3, kcal:614 },
  { cat:"버거", key:"맘스터치 불고기버거", aliases:["맘스터치 불고기버거","맘스 불고기버거"], brand:"맘스터치", unit:"count", baseQty:1, servingName:"1개", gramsPerServing:230, protein:18, carbs:50, sugar:12, fat:21, kcal:461 },
  { cat:"버거", key:"맘스터치 케이준양념감자", aliases:["케이준양념감자","케이준감자","맘스터치 감자","케이준 양념감자"], brand:"맘스터치", unit:"count", baseQty:1, servingName:"1봉", gramsPerServing:150, protein:7, carbs:62.3, sugar:1, fat:24, kcal:493 },
  { cat:"버거", key:"맘스터치 케이준양념감자(중)", aliases:["케이준양념감자 중","케이준감자 중","케이준양념감자(중)"], brand:"맘스터치", unit:"count", baseQty:1, servingName:"1봉(중)", gramsPerServing:180, protein:8, carbs:74.4, sugar:6, fat:25.6, kcal:560 },
  { cat:"버거", key:"맘스터치 할라피뇨너겟", aliases:["할라피뇨너겟","할라피뇨 너겟"], brand:"맘스터치", unit:"count", baseQty:1, servingName:"4조각", gramsPerServing:65, protein:8, carbs:15, sugar:1, fat:10.5, kcal:186 },
  { cat:"버거", key:"맘스터치 싸이순살", aliases:["싸이순살","맘스터치 싸이순살"], brand:"맘스터치", unit:"count", baseQty:1, gramsPerServing:180, protein:28, carbs:20, sugar:2, fat:22, kcal:390 },

  // 노브랜드버거
  { cat:"버거", key:"노브랜드버거 시그니처트리플", aliases:["시그니처트리플","NBB트리플"], brand:"노브랜드버거", unit:"count", baseQty:1, gramsPerServing:330, protein:42, carbs:44, sugar:9, fat:48, kcal:800 },
  { cat:"버거", key:"노브랜드버거 그릴드불고기", aliases:["그릴드불고기","NBB불고기"], brand:"노브랜드버거", unit:"count", baseQty:1, gramsPerServing:171, protein:18, carbs:42, sugar:10, fat:17, kcal:393 },
  { cat:"버거", key:"노브랜드버거 치킨버거", aliases:["노브랜드 치킨버거","NBB치킨"], brand:"노브랜드버거", unit:"count", baseQty:1, gramsPerServing:200, protein:24, carbs:46, sugar:7, fat:24, kcal:500 },
  { cat:"버거", key:"노브랜드버거 더블패티", aliases:["NBB더블","노브랜드 더블패티"], brand:"노브랜드버거", unit:"count", baseQty:1, gramsPerServing:255, protein:34, carbs:42, sugar:8, fat:36, kcal:640 },
  { cat:"버거", key:"노브랜드버거 치즈스테이크", aliases:["치즈스테이크버거","NBB치즈스테이크"], brand:"노브랜드버거", unit:"count", baseQty:1, gramsPerServing:240, protein:28, carbs:48, sugar:8, fat:30, kcal:600 },

  // KFC 추가
  { cat:"버거", key:"KFC 타워버거", aliases:["타워버거"], brand:"KFC", unit:"count", baseQty:1, gramsPerServing:286, protein:34, carbs:67, sugar:7, fat:25, kcal:630 },
  { cat:"버거", key:"KFC 징거더블다운맥스", aliases:["더블다운","징거더블다운"], brand:"KFC", unit:"count", baseQty:1, gramsPerServing:215, protein:38, carbs:12, sugar:2, fat:34, kcal:540 },
  { cat:"버거", key:"KFC 치킨버거", aliases:["KFC 치킨버거"], brand:"KFC", unit:"count", baseQty:1, gramsPerServing:215, protein:26, carbs:46, sugar:6, fat:26, kcal:540 },

  // ---- 피자 (1조각 기준, 라지 8등분) ----
  { cat:"피자", key:"도미노 페퍼로니피자", aliases:["페퍼로니피자","도미노","피자"], brand:"도미노", unit:"count", baseQty:1, protein:12, carbs:33, sugar:3, fat:13, kcal:300 },
  { cat:"피자", key:"피자헛 콤비네이션", aliases:["콤비네이션피자","피자헛"], brand:"피자헛", unit:"count", baseQty:1, protein:11, carbs:34, sugar:4, fat:12, kcal:290 },
  { cat:"피자", key:"포테이토피자", aliases:["포테이토피자"], unit:"count", baseQty:1, protein:11, carbs:38, sugar:4, fat:13, kcal:310 },
  { cat:"피자", key:"고구마피자", aliases:["고구마피자"], unit:"count", baseQty:1, protein:10, carbs:42, sugar:10, fat:12, kcal:320 },
  { cat:"피자", key:"불고기피자", aliases:["불고기피자"], unit:"count", baseQty:1, protein:12, carbs:30, sugar:6, fat:10, kcal:265, gramsPerServing:120 },
  { cat:"피자", key:"치즈피자", aliases:["치즈피자","마르게리타"], unit:"count", baseQty:1, protein:11, carbs:29, sugar:3, fat:9, kcal:245, gramsPerServing:110 },
  { cat:"피자", key:"하와이안피자", aliases:["하와이안피자"], unit:"count", baseQty:1, protein:11, carbs:32, sugar:8, fat:9, kcal:255, gramsPerServing:120 },
  { cat:"피자", key:"쉬림프피자", aliases:["쉬림프피자","새우피자"], unit:"count", baseQty:1, protein:12, carbs:30, sugar:5, fat:9, kcal:250, gramsPerServing:120 },
  // 냉동피자 — 오뚜기·고메 등 콤비네이션/불고기류 평균 (100g당 약 250kcal, 1판 약 380g)
  { cat:"피자", key:"냉동피자", aliases:["냉동피자","냉동 피자","냉도피자","오뚜기피자","오뚜기 피자","고메피자","고메 피자","냉동피자 1판"], unit:"count", baseQty:1, gramsPerServing:380, servingName:"1판", protein:38, carbs:115, sugar:12, fat:37, kcal:945 },
  { cat:"피자", key:"냉동피자 1조각", aliases:["냉동피자 1조각","냉동피자 한조각","냉동 피자 조각","냉동피자 2조각","냉동피자 3조각","냉동피자 4조각","냉동피자 5조각","냉동피자 6조각","냉동피자 7조각","냉동피자 8조각","냉동피자 두조각","냉동피자 세조각"], unit:"count", baseQty:1, gramsPerServing:95, servingName:"1조각(¼판)", protein:9.5, carbs:29, sugar:3, fat:9, kcal:235 },
  { cat:"피자", key:"시카고피자", aliases:["시카고피자","딥디쉬"], unit:"count", baseQty:1, protein:15, carbs:34, sugar:5, fat:16, kcal:340, gramsPerServing:150 },

  // ---- 서브웨이 (15cm 기준) ----
  { cat:"빵류", key:"서브웨이 이탈리안비엠티", aliases:["이탈리안비엠티","비엠티","BMT"], brand:"서브웨이", unit:"count", baseQty:1, protein:20, carbs:45, sugar:7, fat:14, kcal:388, gramsPerServing:226 },
  { cat:"빵류", key:"서브웨이 터키", aliases:["서브웨이 터키","터키샌드위치"], brand:"서브웨이", unit:"count", baseQty:1, protein:18, carbs:42, sugar:6, fat:3, kcal:260, gramsPerServing:220 },
  { cat:"빵류", key:"서브웨이 로티세리치킨", aliases:["로티세리","로티세리치킨"], brand:"서브웨이", unit:"count", baseQty:1, protein:29, carbs:43, sugar:6, fat:6, kcal:350, gramsPerServing:240 },
  { cat:"빵류", key:"서브웨이 에그마요", aliases:["에그마요"], brand:"서브웨이", unit:"count", baseQty:1, protein:16, carbs:44, sugar:5, fat:20, kcal:416, gramsPerServing:238 },
  { cat:"빵류", key:"서브웨이 참치", aliases:["서브웨이 참치","참치샌드위치"], brand:"서브웨이", unit:"count", baseQty:1, protein:19, carbs:42, sugar:5, fat:8, kcal:316, gramsPerServing:238 },

  // ---- 편의점 ----
  { cat:"편의점", key:"삼각김밥", aliases:["삼각김밥"], brand:"편의점", unit:"count", baseQty:1, gramsPerServing:110, protein:4, carbs:38, sugar:2, fat:4, kcal:200 },
  { cat:"편의점", key:"편의점 김밥", aliases:["편의점 김밥","편의점김밥"], brand:"편의점", unit:"count", baseQty:1, gramsPerServing:250, protein:10, carbs:70, sugar:5, fat:12, kcal:450 },
  { cat:"편의점", key:"편의점 도시락", aliases:["편의점 도시락","편의점도시락","도시락"], brand:"편의점", unit:"count", baseQty:1, gramsPerServing:400, protein:25, carbs:100, sugar:8, fat:22, kcal:720 },
  { cat:"편의점", key:"컵라면", aliases:["컵라면","육개장 사발면"], brand:"편의점", unit:"count", baseQty:1, gramsPerServing:110, protein:7, carbs:55, sugar:4, fat:14, kcal:390 },
  { cat:"편의점", key:"닭가슴살 소시지", aliases:["닭가슴살 소시지","닭가슴살소시지","닭소시지"], brand:"편의점", unit:"count", baseQty:1, gramsPerServing:70, protein:14, carbs:3, sugar:1, fat:3, kcal:95 },
  { cat:"편의점", key:"스트링치즈", aliases:["스트링치즈"], brand:"편의점", unit:"count", baseQty:1, gramsPerServing:20, protein:6, carbs:1, sugar:0, fat:5, kcal:70 },
  { cat:"편의점", key:"바나나우유", aliases:["바나나우유"], brand:"편의점", unit:"count", baseQty:1, gramsPerServing:240, protein:5, carbs:27, sugar:26, fat:5, kcal:180, liquidMl:240 },
  { cat:"편의점", key:"콜라", aliases:["콜라"], unit:"count", baseQty:1, gramsPerServing:250, protein:0, carbs:27, sugar:27, fat:0, kcal:108 },
  { cat:"편의점", key:"제로콜라", aliases:["제로콜라","콜라제로","펩시제로"], unit:"count", baseQty:1, gramsPerServing:250, protein:0, carbs:0, sugar:0, fat:0, kcal:0 },
  { cat:"편의점", key:"이온음료", aliases:["게토레이","이온음료"], unit:"count", baseQty:1, gramsPerServing:250, protein:0, carbs:16, sugar:16, fat:0, kcal:62, liquidMl:250 },
  { cat:"편의점", key:"단백질음료", aliases:["단백질음료","셀렉스","프로틴음료","마이밀"], brand:"편의점", unit:"count", baseQty:1, gramsPerServing:200, protein:20, carbs:7, sugar:5, fat:2, kcal:130, liquidMl:200 },
  { cat:"편의점", key:"햄버거(편의점)", aliases:["편의점햄버거"], unit:"count", baseQty:1, protein:14, carbs:38, sugar:6, fat:16, kcal:350, gramsPerServing:180 },
  { cat:"편의점", key:"샌드위치(편의점)", aliases:["편의점샌드위치"], unit:"count", baseQty:1, protein:12, carbs:35, sugar:6, fat:12, kcal:300, gramsPerServing:170 },
  { cat:"편의점", key:"핫바", aliases:["핫바","어묵바"], unit:"count", baseQty:1, protein:8, carbs:14, sugar:4, fat:8, kcal:160, gramsPerServing:80 },
  { cat:"편의점", key:"소시지(편의점)", aliases:["편의점소시지"], unit:"count", baseQty:1, protein:7, carbs:6, sugar:2, fat:12, kcal:160, gramsPerServing:70 },
  { cat:"편의점", key:"컵밥", aliases:["컵밥"], unit:"count", baseQty:1, protein:10, carbs:70, sugar:6, fat:10, kcal:400, gramsPerServing:300 },
  { cat:"편의점", key:"즉석국", aliases:["즉석국","컵국"], unit:"count", baseQty:1, protein:5, carbs:8, sugar:3, fat:3, kcal:80, gramsPerServing:300 },
  { cat:"편의점", key:"훈제계란", aliases:["훈제계란","훈제란"], unit:"count", baseQty:1, protein:6.5, carbs:0.5, sugar:0.3, fat:5, kcal:70, gramsPerServing:50 },
  { cat:"편의점", key:"아이스크림바", aliases:["아이스크림바"], unit:"count", baseQty:1, protein:3, carbs:25, sugar:20, fat:8, kcal:180, gramsPerServing:80 },
  { cat:"편의점", key:"젤리", aliases:["젤리","마이구미"], unit:"count", baseQty:1, protein:3, carbs:40, sugar:30, fat:0, kcal:170, gramsPerServing:50 },

  // ---- 카페 (기본 사이즈 기준) ----
  { cat:"카페", key:"아메리카노", aliases:["아메리카노"], brand:"카페", unit:"count", baseQty:1, protein:0.3, carbs:3, sugar:0, fat:0, kcal:10, liquidMl:355 },
  { cat:"카페", key:"카페라떼", aliases:["카페라떼","라떼"], brand:"카페", unit:"count", baseQty:1, protein:7, carbs:12, sugar:12, fat:6, kcal:150, liquidMl:355 },
  { cat:"카페", key:"바닐라라떼", aliases:["바닐라라떼"], brand:"카페", unit:"count", baseQty:1, protein:7, carbs:35, sugar:33, fat:6, kcal:250, liquidMl:355 },
  { cat:"카페", key:"카라멜마끼아또", aliases:["카라멜마끼아또","마끼아또"], brand:"카페", unit:"count", baseQty:1, protein:8, carbs:38, sugar:35, fat:8, kcal:280, liquidMl:355 },
  { cat:"카페", key:"초코우유", aliases:["초코우유"], unit:"count", baseQty:1, gramsPerServing:240, protein:6, carbs:22, sugar:20, fat:5, kcal:170, liquidMl:240 },
  { cat:"카페", key:"카푸치노", aliases:["카푸치노"], unit:"count", baseQty:1, protein:6, carbs:10, sugar:9, fat:4, kcal:110, gramsPerServing:355 },
  { cat:"카페", key:"에스프레소", aliases:["에스프레소","샷"], unit:"count", baseQty:1, protein:0.3, carbs:1, sugar:0, fat:0.2, kcal:8, gramsPerServing:30 },
  { cat:"카페", key:"콜드브루", aliases:["콜드브루"], unit:"count", baseQty:1, protein:0.5, carbs:2, sugar:0, fat:0, kcal:15, gramsPerServing:355 },
  { cat:"카페", key:"돌체라떼", aliases:["돌체라떼"], unit:"count", baseQty:1, protein:7, carbs:30, sugar:28, fat:8, kcal:220, gramsPerServing:355 },
  { cat:"카페", key:"그린티라떼", aliases:["그린티라떼","녹차라떼"], unit:"count", baseQty:1, protein:7, carbs:32, sugar:28, fat:6, kcal:210, gramsPerServing:355 },
  { cat:"카페", key:"흑당라떼", aliases:["흑당라떼"], unit:"count", baseQty:1, protein:6, carbs:40, sugar:36, fat:7, kcal:250, gramsPerServing:355 },
  { cat:"카페", key:"자몽에이드", aliases:["자몽에이드","에이드"], unit:"count", baseQty:1, protein:0, carbs:34, sugar:32, fat:0, kcal:140, gramsPerServing:400 },
  { cat:"카페", key:"레모네이드", aliases:["레모네이드"], unit:"count", baseQty:1, protein:0, carbs:32, sugar:30, fat:0, kcal:130, gramsPerServing:400 },
  { cat:"카페", key:"핫초코", aliases:["핫초코","코코아"], unit:"count", baseQty:1, protein:6, carbs:32, sugar:28, fat:6, kcal:200, gramsPerServing:300 },

  // ---- 간식 ----
  { cat:"간식", key:"새우깡", aliases:["새우깡"], unit:"count", baseQty:1, protein:6, carbs:60, sugar:5, fat:18, kcal:460, gramsPerServing:90 },
  { cat:"간식", key:"포카칩", aliases:["포카칩"], unit:"count", baseQty:1, protein:5, carbs:48, sugar:3, fat:29, kcal:475, gramsPerServing:87 },
  { cat:"간식", key:"초코파이", aliases:["초코파이","오리온 초코파이"], unit:"count", baseQty:1, gramsPerServing:39, servingName:"1개", protein:2, carbs:23, sugar:12, fat:6, kcal:154 },
  { cat:"간식", key:"오레오", aliases:["오레오"], unit:"count", baseQty:1, protein:1, carbs:10, sugar:6, fat:3, kcal:70, gramsPerServing:15 },
  { cat:"간식", key:"프로틴바", aliases:["프로틴바","단백질바","프로틴바 보충제","프로틴바(보충제)"], unit:"count", baseQty:1, protein:20, carbs:22, sugar:4, fat:7, kcal:225, gramsPerServing:55 },
  { cat:"간식", key:"에너지바", aliases:["에너지바"], unit:"count", baseQty:1, protein:8, carbs:35, sugar:15, fat:9, kcal:250, gramsPerServing:55 },
  { cat:"간식", key:"허니버터칩", aliases:["허니버터칩"], unit:"count", baseQty:1, protein:4, carbs:36, sugar:8, fat:20, kcal:340, gramsPerServing:60 },
  { cat:"간식", key:"홈런볼", aliases:["홈런볼"], unit:"count", baseQty:1, protein:3, carbs:25, sugar:14, fat:12, kcal:220, gramsPerServing:46 },
  { cat:"간식", key:"빼빼로", aliases:["빼빼로"], unit:"count", baseQty:1, protein:4, carbs:35, sugar:20, fat:12, kcal:260, gramsPerServing:52 },
  { cat:"간식", key:"초콜릿바", aliases:["초콜릿","가나초콜릿","초코바"], unit:"count", baseQty:1, protein:2, carbs:18, sugar:16, fat:9, kcal:160, gramsPerServing:45 },
  { cat:"간식", key:"아이스크림콘", aliases:["아이스크림","월드콘","붕어싸만코"], unit:"count", baseQty:1, protein:4, carbs:30, sugar:20, fat:12, kcal:250, gramsPerServing:150 },
  // 편의점 아이스크림 (fatsecret 1개 기준 — 당류는 표기가 없어 탄수화물 중 당 비율로 어림)
  { cat:"편의점", key:"빵빠레 초코", aliases:["빵빠레 초코","빵빠레초코","빵빠레","빵빠래","초코콘 빵빠레","빵빠레 초코콘"], brand:"롯데", unit:"count", baseQty:1, gramsPerServing:100, servingName:"1개", protein:4, carbs:23, sugar:17, fat:8, kcal:180 },
  { cat:"편의점", key:"더위사냥", aliases:["더위사냥","더위 사냥"], brand:"빙그레", unit:"count", baseQty:1, gramsPerServing:140, servingName:"1개(140ml)", protein:0.5, carbs:25, sugar:20, fat:2.5, kcal:125 },
  { cat:"간식", key:"메로나", aliases:["메로나"], unit:"count", baseQty:1, protein:1, carbs:16, sugar:13, fat:2, kcal:85, gramsPerServing:80 },
  { cat:"간식", key:"마카롱", aliases:["마카롱"], unit:"count", baseQty:1, protein:2, carbs:20, sugar:17, fat:6, kcal:140, gramsPerServing:32 },
  { cat:"간식", key:"소금빵", aliases:["소금빵","소금빵 1개","소금빵(빵류)"], unit:"count", baseQty:1, protein:5, carbs:31, sugar:4, fat:13, kcal:260, gramsPerServing:80 },
  { cat:"간식", key:"크로플", aliases:["크로플"], unit:"count", baseQty:1, protein:5, carbs:35, sugar:12, fat:18, kcal:330, gramsPerServing:100 },
  { cat:"간식", key:"붕어빵", aliases:["붕어빵","붕어빵 디저트","붕어빵(디저트)"], unit:"count", baseQty:1, protein:3, carbs:23, sugar:9, fat:2, kcal:120, gramsPerServing:50 },
  { cat:"간식", key:"약과", aliases:["약과"], unit:"count", baseQty:1, protein:1, carbs:20, sugar:12, fat:6, kcal:140, gramsPerServing:40 },

  // ---- 분식 (1인분 기준) ----
  { cat:"분식", key:"라볶이", aliases:["라볶이"], unit:"count", baseQty:1, gramsPerServing:450, protein:14, carbs:95, sugar:18, fat:16, kcal:600 },
  { cat:"분식", key:"쫄면", aliases:["쫄면"], unit:"count", baseQty:1, gramsPerServing:350, protein:10, carbs:85, sugar:15, fat:6, kcal:450 },
  { cat:"분식", key:"잔치국수", aliases:["잔치국수"], unit:"count", baseQty:1, gramsPerServing:500, protein:12, carbs:75, sugar:4, fat:5, kcal:400 },
  { cat:"분식", key:"비빔국수", aliases:["비빔국수"], unit:"count", baseQty:1, gramsPerServing:350, protein:11, carbs:88, sugar:16, fat:7, kcal:480 },
  { cat:"분식", key:"김치볶음밥", aliases:["김치볶음밥"], unit:"count", baseQty:1, gramsPerServing:350, protein:12, carbs:80, sugar:5, fat:16, kcal:540 },
  { cat:"분식", key:"참치김밥", aliases:["참치김밥"], unit:"count", baseQty:1, gramsPerServing:250, protein:12, carbs:58, sugar:4, fat:14, kcal:420 },
  { cat:"분식", key:"치즈김밥", aliases:["치즈김밥"], unit:"count", baseQty:1, gramsPerServing:250, protein:11, carbs:57, sugar:4, fat:12, kcal:400 },
  { cat:"분식", key:"만두", aliases:["만두","군만두","찐만두"], unit:"count", baseQty:1, gramsPerServing:30, protein:3, carbs:9, sugar:1, fat:3, kcal:70 },
  { cat:"분식", key:"떡국", aliases:["떡국"], unit:"count", baseQty:1, gramsPerServing:500, protein:14, carbs:80, sugar:3, fat:8, kcal:470 },
  { cat:"분식", key:"수제비", aliases:["수제비","수제비면","수제비(면류)"], unit:"count", baseQty:1, gramsPerServing:500, protein:12, carbs:70, sugar:3, fat:6, kcal:400 },
  { cat:"분식", key:"김말이", aliases:["김말이","김말이튀김"], unit:"count", baseQty:1, protein:3, carbs:22, sugar:1, fat:10, kcal:190, gramsPerServing:60 },
  { cat:"분식", key:"치즈떡볶이", aliases:["치즈떡볶이"], unit:"count", baseQty:1, protein:14, carbs:72, sugar:18, fat:16, kcal:510, gramsPerServing:400 },
  { cat:"분식", key:"로제떡볶이", aliases:["로제떡볶이"], unit:"count", baseQty:1, protein:12, carbs:74, sugar:20, fat:18, kcal:530, gramsPerServing:400 },
  { cat:"분식", key:"야채김밥", aliases:["야채김밥"], unit:"count", baseQty:1, protein:8, carbs:62, sugar:5, fat:8, kcal:360, gramsPerServing:230 },
  { cat:"분식", key:"소고기김밥", aliases:["소고기김밥"], unit:"count", baseQty:1, protein:14, carbs:64, sugar:6, fat:10, kcal:420, gramsPerServing:250 },
  { cat:"분식", key:"돈까스김밥", aliases:["돈까스김밥"], unit:"count", baseQty:1, protein:15, carbs:70, sugar:6, fat:16, kcal:490, gramsPerServing:260 },
  { cat:"분식", key:"컵떡볶이", aliases:["컵떡볶이"], unit:"count", baseQty:1, protein:5, carbs:45, sugar:12, fat:5, kcal:260, gramsPerServing:200 },

  // ---- 중식 (1인분 기준) ----
  { cat:"중식", key:"탕수육", aliases:["탕수육"], unit:"count", baseQty:1, gramsPerServing:260, protein:22, carbs:60, sugar:25, fat:30, kcal:600 },
  { cat:"중식", key:"마파두부덮밥", aliases:["마파두부"], unit:"count", baseQty:1, gramsPerServing:450, protein:20, carbs:85, sugar:8, fat:20, kcal:600 },
  { cat:"중식", key:"유린기", aliases:["유린기"], unit:"count", baseQty:1, gramsPerServing:250, protein:28, carbs:35, sugar:12, fat:25, kcal:500 },
  { cat:"중식", key:"깐풍기", aliases:["깐풍기"], unit:"count", baseQty:1, gramsPerServing:250, protein:28, carbs:45, sugar:18, fat:28, kcal:580 },
  { cat:"중식", key:"양장피", aliases:["양장피"], unit:"count", baseQty:1, gramsPerServing:300, protein:25, carbs:30, sugar:8, fat:18, kcal:420 },
  { cat:"중식", key:"중화비빔밥", aliases:["중화비빔밥"], unit:"count", baseQty:1, gramsPerServing:500, protein:18, carbs:95, sugar:8, fat:22, kcal:680 },
  { cat:"중식", key:"울면", aliases:["울면"], unit:"count", baseQty:1, gramsPerServing:650, protein:18, carbs:80, sugar:6, fat:12, kcal:520 },
  { cat:"중식", key:"잡채밥", aliases:["잡채밥","잡채덮밥"], unit:"count", baseQty:1, gramsPerServing:450, protein:16, carbs:113, sugar:12, fat:17, kcal:670 },
  { cat:"중식", key:"고추잡채", aliases:["고추잡채"], unit:"count", baseQty:1, gramsPerServing:250, protein:20, carbs:25, sugar:8, fat:18, kcal:380 },
  { cat:"중식", key:"볶음밥(중식)", aliases:["중국집볶음밥"], unit:"count", baseQty:1, protein:14, carbs:88, sugar:6, fat:18, kcal:590, gramsPerServing:450 },
  { cat:"중식", key:"깐쇼새우", aliases:["깐쇼새우"], unit:"count", baseQty:1, protein:22, carbs:40, sugar:18, fat:20, kcal:430, gramsPerServing:250 },
  { cat:"중식", key:"멘보샤", aliases:["멘보샤"], unit:"count", baseQty:1, protein:16, carbs:30, sugar:4, fat:26, kcal:410, gramsPerServing:180 },
  { cat:"중식", key:"마라샹궈", aliases:["마라샹궈"], unit:"count", baseQty:1, protein:24, carbs:35, sugar:6, fat:32, kcal:530, gramsPerServing:500 },
  { cat:"중식", key:"꿔바로우", aliases:["꿔바로우","찹쌀탕수육"], unit:"count", baseQty:1, protein:18, carbs:55, sugar:22, fat:24, kcal:500, gramsPerServing:300 },
  { cat:"중식", key:"동파육", aliases:["동파육"], unit:"count", baseQty:1, protein:20, carbs:12, sugar:10, fat:38, kcal:470, gramsPerServing:200 },
  { cat:"중식", key:"게살볶음밥", aliases:["게살볶음밥"], unit:"count", baseQty:1, protein:16, carbs:85, sugar:5, fat:16, kcal:570, gramsPerServing:450 },

  // ---- 일식 (1인분 기준) ----
  { cat:"일식", key:"초밥", aliases:["초밥","스시"], unit:"count", baseQty:1, gramsPerServing:300, protein:24, carbs:90, sugar:8, fat:8, kcal:520 },
  { cat:"일식", key:"연어초밥", aliases:["연어초밥"], unit:"count", baseQty:1, gramsPerServing:300, protein:26, carbs:88, sugar:8, fat:14, kcal:570 },
  { cat:"일식", key:"규동", aliases:["규동","소고기덮밥"], unit:"count", baseQty:1, gramsPerServing:450, protein:24, carbs:95, sugar:12, fat:18, kcal:650 },
  { cat:"일식", key:"가츠동", aliases:["가츠동","돈까스덮밥"], unit:"count", baseQty:1, gramsPerServing:450, protein:26, carbs:100, sugar:10, fat:28, kcal:750 },
  { cat:"일식", key:"텐동", aliases:["텐동","튀김덮밥"], unit:"count", baseQty:1, gramsPerServing:450, protein:18, carbs:105, sugar:8, fat:26, kcal:720 },
  { cat:"일식", key:"라멘", aliases:["라멘"], unit:"count", baseQty:1, gramsPerServing:550, protein:22, carbs:80, sugar:6, fat:24, kcal:600 },
  { cat:"일식", key:"우나기동", aliases:["우나기동","장어덮밥"], unit:"count", baseQty:1, gramsPerServing:450, protein:28, carbs:95, sugar:12, fat:22, kcal:700 },
  { cat:"일식", key:"오야꼬동", aliases:["오야꼬동","닭고기덮밥"], unit:"count", baseQty:1, gramsPerServing:450, protein:28, carbs:90, sugar:10, fat:16, kcal:620 },
  { cat:"일식", key:"소바", aliases:["소바","메밀국수"], unit:"count", baseQty:1, gramsPerServing:400, protein:14, carbs:70, sugar:4, fat:3, kcal:380 },
  { cat:"일식", key:"연어사시미", aliases:["연어사시미","사시미","회"], unit:"count", baseQty:1, gramsPerServing:150, protein:30, carbs:0, sugar:0, fat:18, kcal:280 },
  { cat:"일식", key:"돈코츠라멘", aliases:["돈코츠라멘","돈코츠"], unit:"count", baseQty:1, protein:24, carbs:70, sugar:5, fat:22, kcal:580, gramsPerServing:700 },
  { cat:"일식", key:"미소라멘", aliases:["미소라멘"], unit:"count", baseQty:1, protein:20, carbs:68, sugar:6, fat:18, kcal:520, gramsPerServing:700 },
  { cat:"일식", key:"냉소바", aliases:["냉소바","자루소바","냉모밀","모밀"], unit:"count", baseQty:1, protein:14, carbs:62, sugar:4, fat:2, kcal:340, gramsPerServing:400 },
  { cat:"일식", key:"가라아게", aliases:["가라아게","닭가라아게"], unit:"count", baseQty:1, protein:20, carbs:18, sugar:2, fat:18, kcal:310, gramsPerServing:150 },
  { cat:"일식", key:"치킨카츠", aliases:["치킨카츠","치킨까스"], unit:"count", baseQty:1, protein:28, carbs:32, sugar:3, fat:22, kcal:440, gramsPerServing:250 },
  { cat:"일식", key:"회덮밥", aliases:["회덮밥"], unit:"count", baseQty:1, protein:28, carbs:80, sugar:8, fat:10, kcal:520, gramsPerServing:450 },
  { cat:"일식", key:"타코야끼", aliases:["타코야끼"], unit:"count", baseQty:1, protein:8, carbs:30, sugar:4, fat:12, kcal:260, gramsPerServing:120 },
  { cat:"일식", key:"모밀소바", aliases:["모밀소바"], unit:"count", baseQty:1, protein:13, carbs:60, sugar:3, fat:2, kcal:330, gramsPerServing:400 },

  // ---- 아시안 (1인분 기준) ----
  { cat:"아시안", key:"팟타이", aliases:["팟타이"], unit:"count", baseQty:1, gramsPerServing:350, protein:18, carbs:85, sugar:15, fat:16, kcal:580 },
  { cat:"아시안", key:"나시고랭", aliases:["나시고랭"], unit:"count", baseQty:1, gramsPerServing:400, protein:16, carbs:90, sugar:8, fat:18, kcal:600 },
  { cat:"아시안", key:"분짜", aliases:["분짜"], unit:"count", baseQty:1, gramsPerServing:400, protein:24, carbs:70, sugar:12, fat:14, kcal:520 },
  { cat:"아시안", key:"카오팟", aliases:["카오팟","태국볶음밥"], unit:"count", baseQty:1, gramsPerServing:400, protein:16, carbs:88, sugar:6, fat:16, kcal:570 },
  { cat:"아시안", key:"똠얌꿍", aliases:["똠얌꿍"], unit:"count", baseQty:1, gramsPerServing:450, protein:18, carbs:20, sugar:6, fat:10, kcal:250 },
  { cat:"아시안", key:"반미", aliases:["반미"], unit:"count", baseQty:1, gramsPerServing:250, protein:18, carbs:55, sugar:8, fat:16, kcal:440 },
  { cat:"아시안", key:"월남쌈", aliases:["월남쌈","고이꾸언"], unit:"count", baseQty:1, gramsPerServing:300, protein:14, carbs:35, sugar:6, fat:5, kcal:250 },
  { cat:"아시안", key:"팟씨유", aliases:["팟씨유"], unit:"count", baseQty:1, protein:16, carbs:72, sugar:10, fat:16, kcal:500, gramsPerServing:400 },
  { cat:"아시안", key:"그린커리", aliases:["그린커리","태국카레"], unit:"count", baseQty:1, protein:18, carbs:22, sugar:8, fat:24, kcal:380, gramsPerServing:350 },
  { cat:"아시안", key:"마사만커리", aliases:["마사만커리"], unit:"count", baseQty:1, protein:20, carbs:28, sugar:10, fat:26, kcal:430, gramsPerServing:350 },
  { cat:"아시안", key:"커리(인도)", aliases:["인도커리","버터치킨"], unit:"count", baseQty:1, protein:24, carbs:20, sugar:8, fat:26, kcal:420, gramsPerServing:350 },
  { cat:"아시안", key:"난", aliases:["난","인도난","난 1장","난(빵류)"], unit:"count", baseQty:1, protein:8, carbs:45, sugar:3, fat:6, kcal:260, gramsPerServing:90 },
  { cat:"아시안", key:"사테", aliases:["사테","꼬치사테"], unit:"count", baseQty:1, protein:20, carbs:8, sugar:5, fat:12, kcal:220, gramsPerServing:120 },
  { cat:"아시안", key:"스프링롤", aliases:["스프링롤","짜조"], unit:"count", baseQty:1, protein:6, carbs:22, sugar:3, fat:10, kcal:190, gramsPerServing:100 },

  // ---- 샐러드·건강식 (1인분 기준) ----
  { cat:"샐러드·건강식", key:"포케", aliases:["포케","포케볼"], unit:"count", baseQty:1, gramsPerServing:350, protein:28, carbs:55, sugar:8, fat:14, kcal:450 },
  { cat:"샐러드·건강식", key:"닭가슴살 도시락", aliases:["닭가슴살 도시락","닭가슴살도시락"], unit:"count", baseQty:1, gramsPerServing:350, protein:35, carbs:45, sugar:5, fat:8, kcal:400 },
  { cat:"샐러드·건강식", key:"프로틴 도시락", aliases:["프로틴 도시락","프로틴도시락"], unit:"count", baseQty:1, gramsPerServing:350, protein:40, carbs:50, sugar:6, fat:10, kcal:450 },
  { cat:"샐러드·건강식", key:"오트밀볼", aliases:["오트밀볼","오버나이트오트밀"], unit:"count", baseQty:1, gramsPerServing:300, protein:15, carbs:50, sugar:15, fat:10, kcal:350 },
  { cat:"샐러드·건강식", key:"연어 포케", aliases:["연어포케","연어 포케"], unit:"count", baseQty:1, gramsPerServing:350, protein:26, carbs:50, sugar:8, fat:18, kcal:470 },
  { cat:"샐러드·건강식", key:"두부 샐러드", aliases:["두부샐러드","두부 샐러드"], unit:"count", baseQty:1, protein:18, carbs:15, sugar:6, fat:12, kcal:260 },
  { cat:"샐러드·건강식", key:"과일 샐러드", aliases:["과일샐러드","과일 샐러드"], unit:"count", baseQty:1, protein:2, carbs:30, sugar:24, fat:2, kcal:150 },
  { cat:"샐러드·건강식", key:"시저샐러드", aliases:["시저샐러드"], unit:"count", baseQty:1, protein:12, carbs:12, sugar:4, fat:20, kcal:280, gramsPerServing:250 },
  { cat:"샐러드·건강식", key:"그릭샐러드", aliases:["그릭샐러드"], unit:"count", baseQty:1, protein:8, carbs:10, sugar:5, fat:16, kcal:220, gramsPerServing:250 },
  { cat:"샐러드·건강식", key:"닭가슴살 샐러드볼", aliases:["닭가슴살볼"], unit:"count", baseQty:1, protein:30, carbs:25, sugar:6, fat:10, kcal:320, gramsPerServing:350 },
  { cat:"샐러드·건강식", key:"연어 샐러드", aliases:["연어샐러드"], unit:"count", baseQty:1, protein:26, carbs:12, sugar:5, fat:18, kcal:330, gramsPerServing:300 },
  { cat:"샐러드·건강식", key:"퀴노아볼", aliases:["퀴노아볼","퀴노아샐러드"], unit:"count", baseQty:1, protein:14, carbs:45, sugar:6, fat:12, kcal:350, gramsPerServing:300 },
  { cat:"샐러드·건강식", key:"아사이볼", aliases:["아사이볼"], unit:"count", baseQty:1, protein:6, carbs:55, sugar:30, fat:10, kcal:320, gramsPerServing:300 },
  { cat:"샐러드·건강식", key:"스무디볼", aliases:["스무디볼"], unit:"count", baseQty:1, protein:8, carbs:50, sugar:32, fat:8, kcal:300, gramsPerServing:300 },
  { cat:"샐러드·건강식", key:"병아리콩샐러드", aliases:["병아리콩샐러드"], unit:"count", baseQty:1, protein:12, carbs:35, sugar:6, fat:10, kcal:280, gramsPerServing:250 },

  // ---- 빵류 (1개 기준) ----
  { cat:"빵류", key:"크루아상", aliases:["크루아상","크로와상"], unit:"count", baseQty:1, protein:5, carbs:26, sugar:6, fat:14, kcal:250, gramsPerServing:60 },
  { cat:"빵류", key:"단팥빵", aliases:["단팥빵"], unit:"count", baseQty:1, protein:6, carbs:50, sugar:22, fat:6, kcal:280, gramsPerServing:90 },
  { cat:"빵류", key:"크림빵", aliases:["크림빵","생크림빵","크림빵(디저트)"], unit:"count", baseQty:1, protein:6, carbs:48, sugar:20, fat:10, kcal:310, gramsPerServing:90 },
  { cat:"빵류", key:"소보로빵", aliases:["소보로빵","곰보빵"], unit:"count", baseQty:1, protein:6, carbs:52, sugar:18, fat:12, kcal:330, gramsPerServing:90 },
  { cat:"빵류", key:"모닝빵", aliases:["모닝빵"], unit:"count", baseQty:1, protein:3, carbs:18, sugar:3, fat:2, kcal:100, gramsPerServing:30 },
  { cat:"빵류", key:"바게트", aliases:["바게트"], unit:"count", baseQty:1, protein:3, carbs:15, sugar:0, fat:0.5, kcal:80, gramsPerServing:30 },
  { cat:"빵류", key:"치아바타", aliases:["치아바타","치아바타 1개","치아바타빵"], unit:"count", baseQty:1, protein:9, carbs:52, sugar:2, fat:4, kcal:270, gramsPerServing:100 },
  { cat:"빵류", key:"에그샌드위치", aliases:["에그샌드위치","계란샌드위치"], unit:"count", baseQty:1, protein:14, carbs:35, sugar:5, fat:18, kcal:360, gramsPerServing:180 },
  { cat:"빵류", key:"클럽샌드위치", aliases:["클럽샌드위치"], unit:"count", baseQty:1, protein:24, carbs:40, sugar:6, fat:20, kcal:450, gramsPerServing:250 },
  { cat:"빵류", key:"통밀식빵", aliases:["통밀식빵"], unit:"count", baseQty:1, protein:4, carbs:14, sugar:1.5, fat:1.5, kcal:85, gramsPerServing:35 },
  { cat:"빵류", key:"햄치즈샌드위치", aliases:["햄치즈샌드위치"], unit:"count", baseQty:1, protein:16, carbs:34, sugar:5, fat:14, kcal:330, gramsPerServing:180 },
  { cat:"빵류", key:"BLT샌드위치", aliases:["BLT","BLT샌드위치"], unit:"count", baseQty:1, protein:14, carbs:36, sugar:5, fat:16, kcal:350, gramsPerServing:190 },
  { cat:"빵류", key:"치아바타샌드위치", aliases:["치아바타샌드"], unit:"count", baseQty:1, protein:18, carbs:42, sugar:5, fat:14, kcal:370, gramsPerServing:200 },
  { cat:"빵류", key:"마늘바게트", aliases:["마늘바게트","마늘빵"], unit:"count", baseQty:1, protein:5, carbs:30, sugar:4, fat:10, kcal:230, gramsPerServing:70 },
  { cat:"빵류", key:"피자빵", aliases:["피자빵"], unit:"count", baseQty:1, protein:9, carbs:38, sugar:6, fat:12, kcal:290, gramsPerServing:110 },
  { cat:"빵류", key:"햄버거번", aliases:["햄버거번","번"], unit:"count", baseQty:1, protein:5, carbs:28, sugar:4, fat:3, kcal:160, gramsPerServing:60 },
  { cat:"빵류", key:"또띠아", aliases:["또띠아","토르티야"], unit:"count", baseQty:1, protein:4, carbs:26, sugar:1, fat:4, kcal:150, gramsPerServing:50 },
  { cat:"빵류", key:"프레첼", aliases:["프레첼","프레첼번","프레첼빵"], unit:"count", baseQty:1, protein:8, carbs:50, sugar:4, fat:4, kcal:270, gramsPerServing:90 },
  { cat:"빵류", key:"맘모스빵", aliases:["맘모스빵"], unit:"count", baseQty:1, protein:8, carbs:62, sugar:22, fat:18, kcal:440, gramsPerServing:130 },
  { cat:"빵류", key:"고로케", aliases:["고로케","야채고로케"], unit:"count", baseQty:1, protein:6, carbs:32, sugar:4, fat:14, kcal:270, gramsPerServing:90 },
  { cat:"빵류", key:"미니 카스테라(낱개)", aliases:["미니 카스테라","미니카스테라","낱개 카스테라","카스테라 낱개","개별포장 카스테라"], unit:"count", baseQty:1, gramsPerServing:35, servingName:"1봉", protein:2.4, carbs:20.8, sugar:8.7, fat:1.3, kcal:107 },
  { cat:"빵류", key:"카스테라", aliases:["카스테라","카스테라빵"], unit:"count", baseQty:1, protein:6, carbs:40, sugar:22, fat:8, kcal:250, gramsPerServing:80 },
  { cat:"빵류", key:"밤식빵", aliases:["밤식빵"], unit:"count", baseQty:1, protein:6, carbs:45, sugar:15, fat:8, kcal:280, gramsPerServing:100 },
  { cat:"빵류", key:"옥수수빵", aliases:["옥수수빵"], unit:"count", baseQty:1, protein:6, carbs:42, sugar:12, fat:9, kcal:270, gramsPerServing:100 },
  { cat:"빵류", key:"치즈빵", aliases:["치즈빵"], unit:"count", baseQty:1, protein:9, carbs:38, sugar:6, fat:12, kcal:290, gramsPerServing:100 },
  { cat:"빵류", key:"마늘크림빵", aliases:["마늘크림빵","마늘바게트빵"], unit:"count", baseQty:1, protein:7, carbs:42, sugar:10, fat:16, kcal:340, gramsPerServing:110 },
  { cat:"빵류", key:"팥빵", aliases:["팥빵","앙금빵"], unit:"count", baseQty:1, protein:7, carbs:55, sugar:24, fat:6, kcal:300, gramsPerServing:100 },
  { cat:"빵류", key:"슈크림빵", aliases:["슈크림빵","슈크림"], unit:"count", baseQty:1, protein:7, carbs:42, sugar:20, fat:14, kcal:330, gramsPerServing:100 },
  { cat:"빵류", key:"초코빵", aliases:["초코빵","초코소라빵"], unit:"count", baseQty:1, protein:6, carbs:45, sugar:22, fat:14, kcal:340, gramsPerServing:100 },
  { cat:"빵류", key:"블루베리베이글", aliases:["블루베리베이글"], unit:"count", baseQty:1, protein:9, carbs:58, sugar:12, fat:2, kcal:290, gramsPerServing:100 },
  { cat:"빵류", key:"치즈베이글", aliases:["치즈베이글"], unit:"count", baseQty:1, protein:12, carbs:54, sugar:5, fat:6, kcal:320, gramsPerServing:105 },
  { cat:"빵류", key:"깜빠뉴", aliases:["깜빠뉴","캉파뉴"], unit:"count", baseQty:1, protein:8, carbs:48, sugar:2, fat:2, kcal:250, gramsPerServing:90 },
  { cat:"빵류", key:"사워도우", aliases:["사워도우"], unit:"count", baseQty:1, protein:8, carbs:46, sugar:2, fat:1.5, kcal:240, gramsPerServing:90 },
  { cat:"빵류", key:"포카치아", aliases:["포카치아"], unit:"count", baseQty:1, protein:7, carbs:44, sugar:2, fat:10, kcal:300, gramsPerServing:100 },
  { cat:"빵류", key:"브리오슈", aliases:["브리오슈"], unit:"count", baseQty:1, protein:7, carbs:40, sugar:10, fat:14, kcal:320, gramsPerServing:85 },
  { cat:"빵류", key:"팽오쇼콜라", aliases:["팽오쇼콜라","초코크루아상"], unit:"count", baseQty:1, protein:6, carbs:36, sugar:12, fat:18, kcal:340, gramsPerServing:80 },
  { cat:"빵류", key:"크로크무슈", aliases:["크로크무슈"], unit:"count", baseQty:1, protein:20, carbs:34, sugar:5, fat:22, kcal:420, gramsPerServing:180 },
  { cat:"빵류", key:"프렌치바게트", aliases:["프렌치바게트"], unit:"count", baseQty:1, protein:9, carbs:55, sugar:2, fat:1.5, kcal:270, gramsPerServing:100 },
  { cat:"빵류", key:"치킨샌드위치", aliases:["치킨샌드위치"], unit:"count", baseQty:1, protein:22, carbs:36, sugar:5, fat:14, kcal:360, gramsPerServing:200 },
  { cat:"빵류", key:"불고기샌드위치", aliases:["불고기샌드위치"], unit:"count", baseQty:1, protein:20, carbs:38, sugar:8, fat:14, kcal:360, gramsPerServing:200 },
  { cat:"빵류", key:"햄치즈토스트", aliases:["햄치즈토스트"], unit:"count", baseQty:1, protein:16, carbs:32, sugar:5, fat:15, kcal:330, gramsPerServing:150 },
  { cat:"빵류", key:"잼토스트", aliases:["잼토스트"], unit:"count", baseQty:1, protein:5, carbs:38, sugar:16, fat:6, kcal:220, gramsPerServing:80 },
  { cat:"빵류", key:"버터토스트", aliases:["버터토스트"], unit:"count", baseQty:1, protein:4, carbs:30, sugar:3, fat:12, kcal:250, gramsPerServing:70 },
  { cat:"빵류", key:"핫도그빵", aliases:["핫도그빵","핫도그번"], unit:"count", baseQty:1, protein:5, carbs:30, sugar:4, fat:3, kcal:170, gramsPerServing:60 },
  { cat:"빵류", key:"피타브레드", aliases:["피타","피타브레드"], unit:"count", baseQty:1, protein:6, carbs:33, sugar:1, fat:1, kcal:165, gramsPerServing:60 },
  { cat:"빵류", key:"모닝롤", aliases:["모닝롤","버터롤"], unit:"count", baseQty:1, protein:5, carbs:28, sugar:5, fat:6, kcal:190, gramsPerServing:60 },
  { cat:"빵류", key:"우유식빵", aliases:["우유식빵"], unit:"count", baseQty:1, protein:4, carbs:16, sugar:3, fat:2, kcal:100, gramsPerServing:40 },
  { cat:"빵류", key:"호밀빵", aliases:["호밀빵","라이브레드"], unit:"count", baseQty:1, protein:5, carbs:30, sugar:2, fat:1.5, kcal:160, gramsPerServing:60 },

  // ---- 음료 (1잔/1캔 기준) ----
  { cat:"음료", key:"제로사이다", aliases:["제로사이다","사이다제로"], unit:"count", baseQty:1, gramsPerServing:250, protein:0, carbs:0, sugar:0, fat:0, kcal:0, liquidMl:250 },
  { cat:"음료", key:"사이다", aliases:["사이다"], unit:"count", baseQty:1, gramsPerServing:250, protein:0, carbs:27, sugar:27, fat:0, kcal:100, liquidMl:250 },
  { cat:"음료", key:"콤부차", aliases:["콤부차"], unit:"count", baseQty:1, protein:0, carbs:8, sugar:6, fat:0, kcal:35, liquidMl:300 },
  { cat:"음료", key:"스무디", aliases:["스무디"], unit:"count", baseQty:1, protein:3, carbs:45, sugar:38, fat:2, kcal:210, liquidMl:400 },
  { cat:"음료", key:"아이스티", aliases:["아이스티","복숭아아이스티"], unit:"count", baseQty:1, protein:0, carbs:30, sugar:28, fat:0, kcal:120, liquidMl:400 },
  { cat:"음료", key:"에너지드링크", aliases:["에너지드링크","핫식스","몬스터"], unit:"count", baseQty:1, gramsPerServing:250, protein:0, carbs:28, sugar:27, fat:0, kcal:110, liquidMl:250 },
  { cat:"음료", key:"제로에너지드링크", aliases:["몬스터제로","에너지드링크제로"], unit:"count", baseQty:1, gramsPerServing:250, protein:0, carbs:2, sugar:0, fat:0, kcal:10, liquidMl:250 },
  { cat:"음료", key:"오렌지주스", aliases:["오렌지주스"], unit:"count", baseQty:1, gramsPerServing:200, protein:2, carbs:26, sugar:22, fat:0, kcal:110, liquidMl:200 },
  { cat:"음료", key:"보리차", aliases:["보리차"], unit:"count", baseQty:1, protein:0, carbs:0, sugar:0, fat:0, kcal:0, gramsPerServing:500 },
  { cat:"음료", key:"탄산수", aliases:["탄산수","스파클링워터"], unit:"count", baseQty:1, protein:0, carbs:0, sugar:0, fat:0, kcal:0, gramsPerServing:500 },
  { cat:"음료", key:"포도주스", aliases:["포도주스"], unit:"count", baseQty:1, protein:0.5, carbs:36, sugar:34, fat:0, kcal:150, gramsPerServing:250 },
  { cat:"음료", key:"토마토주스", aliases:["토마토주스"], unit:"count", baseQty:1, protein:2, carbs:10, sugar:8, fat:0, kcal:45, gramsPerServing:250 },
  { cat:"음료", key:"식혜", aliases:["식혜"], unit:"count", baseQty:1, protein:1, carbs:40, sugar:32, fat:0, kcal:165, gramsPerServing:250 },
  { cat:"음료", key:"수정과", aliases:["수정과"], unit:"count", baseQty:1, protein:0.2, carbs:34, sugar:30, fat:0, kcal:135, gramsPerServing:250 },
  { cat:"음료", key:"밀크티", aliases:["밀크티","버블티"], unit:"count", baseQty:1, protein:4, carbs:45, sugar:38, fat:6, kcal:250, gramsPerServing:400 },
  { cat:"음료", key:"코코넛워터", aliases:["코코넛워터"], unit:"count", baseQty:1, protein:1, carbs:14, sugar:12, fat:0, kcal:60, gramsPerServing:330 },
  { cat:"음료", key:"사과주스", aliases:["사과주스"], unit:"count", baseQty:1, protein:0.3, carbs:28, sugar:26, fat:0, kcal:115, gramsPerServing:250 },

  // ---- 반찬·야채 (1인분/한 접시 기준) ----
  { cat:"반찬·야채", key:"장조림", aliases:["장조림","소고기장조림"], unit:"count", baseQty:1, protein:15, carbs:6, sugar:4, fat:5, kcal:130 },
  { cat:"반찬·야채", key:"계란찜", aliases:["계란찜","달걀찜"], unit:"count", baseQty:1, protein:13, carbs:3, sugar:1, fat:9, kcal:150 },
  { cat:"반찬·야채", key:"계란말이", aliases:["계란말이","달걀말이"], unit:"count", baseQty:1, protein:12, carbs:3, sugar:1, fat:12, kcal:170 },
  { cat:"반찬·야채", key:"콩나물무침", aliases:["콩나물무침"], unit:"count", baseQty:1, protein:3, carbs:5, sugar:1, fat:3, kcal:60 },
  { cat:"반찬·야채", key:"시금치나물", aliases:["시금치","시금치나물"], unit:"count", baseQty:1, protein:3, carbs:4, sugar:1, fat:3, kcal:55 },
  { cat:"반찬·야채", key:"멸치볶음", aliases:["멸치볶음","멸치"], unit:"count", baseQty:1, gramsPerServing:40, protein:9, carbs:8, sugar:5, fat:5, kcal:120 },
  { cat:"반찬·야채", key:"어묵볶음", aliases:["어묵볶음"], unit:"count", baseQty:1, protein:7, carbs:12, sugar:4, fat:6, kcal:130 },
  { cat:"반찬·야채", key:"진미채무침", aliases:["진미채","진미채무침","오징어채"], unit:"count", baseQty:1, gramsPerServing:50, protein:10, carbs:12, sugar:8, fat:5, kcal:140 },
  { cat:"반찬·야채", key:"김치", aliases:["김치","배추김치"], unit:"count", baseQty:1, protein:1, carbs:4, sugar:2, fat:0.3, kcal:25 },
  { cat:"반찬·야채", key:"깍두기", aliases:["깍두기"], unit:"count", baseQty:1, protein:1, carbs:5, sugar:3, fat:0.2, kcal:30 },
  { cat:"반찬·야채", key:"오이무침", aliases:["오이무침","오이"], unit:"count", baseQty:1, protein:1, carbs:5, sugar:3, fat:2, kcal:45 },
  { cat:"반찬·야채", key:"무생채", aliases:["무생채","무채"], unit:"count", baseQty:1, protein:1, carbs:6, sugar:3, fat:2, kcal:45 },
  { cat:"반찬·야채", key:"애호박볶음", aliases:["애호박볶음","호박볶음"], unit:"count", baseQty:1, protein:2, carbs:6, sugar:3, fat:4, kcal:70 },
  { cat:"반찬·야채", key:"가지볶음", aliases:["가지볶음","가지"], unit:"count", baseQty:1, protein:2, carbs:7, sugar:4, fat:5, kcal:80 },
  { cat:"반찬·야채", key:"버섯볶음", aliases:["버섯볶음","버섯"], unit:"count", baseQty:1, protein:3, carbs:6, sugar:2, fat:4, kcal:70 },
  { cat:"반찬·야채", key:"두부조림", aliases:["두부조림"], unit:"count", baseQty:1, protein:11, carbs:6, sugar:3, fat:8, kcal:150 },
  { cat:"반찬·야채", key:"감자조림", aliases:["감자조림"], unit:"count", baseQty:1, protein:2, carbs:22, sugar:6, fat:3, kcal:130 },
  { cat:"반찬·야채", key:"연근조림", aliases:["연근조림","연근"], unit:"count", baseQty:1, protein:2, carbs:20, sugar:9, fat:2, kcal:110 },
  { cat:"반찬·야채", key:"우엉조림", aliases:["우엉조림","우엉"], unit:"count", baseQty:1, protein:2, carbs:18, sugar:8, fat:2, kcal:100 },
  { cat:"반찬·야채", key:"메추리알장조림", aliases:["메추리알장조림","메추리알"], unit:"count", baseQty:1, protein:12, carbs:5, sugar:3, fat:9, kcal:150 },
  { cat:"반찬·야채", key:"김", aliases:["조미김","김"], unit:"count", baseQty:1, gramsPerServing:4, protein:1, carbs:1, sugar:0, fat:1, kcal:20 },
  { cat:"반찬·야채", key:"나물비빔", aliases:["나물","나물반찬"], unit:"count", baseQty:1, protein:2, carbs:5, sugar:1, fat:3, kcal:55 },
  { cat:"반찬·야채", key:"브로콜리무침", aliases:["브로콜리무침"], unit:"count", baseQty:1, protein:3, carbs:6, sugar:2, fat:3, kcal:60 },
  { cat:"반찬·야채", key:"양배추찜", aliases:["양배추찜","양배추"], unit:"count", baseQty:1, protein:2, carbs:8, sugar:5, fat:0.3, kcal:45 },
  { cat:"반찬·야채", key:"단무지", aliases:["단무지"], unit:"count", baseQty:1, protein:0.5, carbs:6, sugar:5, fat:0, kcal:25 },
  { cat:"반찬·야채", key:"고사리나물", aliases:["고사리","고사리나물"], unit:"count", baseQty:1, protein:2, carbs:5, sugar:1, fat:3, kcal:55 },
  { cat:"반찬·야채", key:"도라지무침", aliases:["도라지","도라지무침"], unit:"count", baseQty:1, protein:2, carbs:9, sugar:3, fat:3, kcal:70 },
  { cat:"반찬·야채", key:"파김치", aliases:["파김치"], unit:"count", baseQty:1, protein:1, carbs:5, sugar:2, fat:0.3, kcal:30 },
  { cat:"반찬·야채", key:"제육볶음(반찬 1접시)", aliases:["제육볶음 반찬"], unit:"count", baseQty:1, protein:15, carbs:10, sugar:5, fat:12, kcal:220 },
  { cat:"반찬·야채", key:"코다리조림", aliases:["코다리조림","코다리"], unit:"count", baseQty:1, protein:18, carbs:8, sugar:5, fat:6, kcal:170 },
  { cat:"반찬·야채", key:"상추", aliases:["상추","쌈상추"], unit:"count", baseQty:1, gramsPerServing:10, protein:0.1, carbs:0.3, sugar:0.1, fat:0, kcal:2 },
  { cat:"반찬·야채", key:"깻잎", aliases:["깻잎","깻잎쌈"], unit:"count", baseQty:1, gramsPerServing:2, protein:0.1, carbs:0.2, sugar:0, fat:0, kcal:1 },
  { cat:"반찬·야채", key:"양상추", aliases:["양상추","아이스버그"], unit:"gram", baseQty:100, protein:0.9, carbs:3, sugar:2, fat:0.1, kcal:14 },
  { cat:"반찬·야채", key:"오이(생)", aliases:["오이(생)","생오이","오이슬라이스"], unit:"gram", baseQty:100, protein:0.7, carbs:3.6, sugar:1.7, fat:0.1, kcal:15 },
  { cat:"반찬·야채", key:"숙주나물", aliases:["숙주","숙주나물"], unit:"count", baseQty:1, protein:2, carbs:4, sugar:1, fat:3, kcal:50, gramsPerServing:80 },
  { cat:"반찬·야채", key:"도토리묵", aliases:["도토리묵","묵무침"], unit:"count", baseQty:1, protein:2, carbs:10, sugar:1, fat:3, kcal:70, gramsPerServing:100 },
  { cat:"반찬·야채", key:"잡채", aliases:["잡채"], not:/어묵\s*잡채/, unit:"count", baseQty:1, servingName:"반찬 접시", protein:4, carbs:26, sugar:6, fat:6.5, kcal:180, gramsPerServing:120 },
  { cat:"반찬·야채", key:"오징어채볶음", aliases:["오징어채볶음"], unit:"count", baseQty:1, protein:11, carbs:13, sugar:8, fat:5, kcal:145, gramsPerServing:40 },
  { cat:"반찬·야채", key:"꽈리고추볶음", aliases:["꽈리고추","꽈리고추볶음"], unit:"count", baseQty:1, protein:2, carbs:6, sugar:2, fat:5, kcal:75, gramsPerServing:60 },
  { cat:"반찬·야채", key:"건새우볶음", aliases:["건새우","건새우볶음"], unit:"count", baseQty:1, protein:12, carbs:6, sugar:3, fat:5, kcal:115, gramsPerServing:30 },
  { cat:"반찬·야채", key:"북어채무침", aliases:["북어채","북어채무침"], unit:"count", baseQty:1, protein:14, carbs:8, sugar:4, fat:4, kcal:125, gramsPerServing:40 },
  { cat:"반찬·야채", key:"미역줄기볶음", aliases:["미역줄기","미역줄기볶음"], unit:"count", baseQty:1, protein:1.5, carbs:5, sugar:1, fat:4, kcal:60, gramsPerServing:60 },
  { cat:"반찬·야채", key:"총각김치", aliases:["총각김치","알타리김치","알타리"], unit:"count", baseQty:1, protein:1, carbs:5, sugar:3, fat:0.3, kcal:30, gramsPerServing:60 },
  { cat:"반찬·야채", key:"겉절이", aliases:["겉절이","배추겉절이"], unit:"count", baseQty:1, protein:1, carbs:4, sugar:2, fat:1, kcal:30, gramsPerServing:60 },
  { cat:"반찬·야채", key:"오이소박이", aliases:["오이소박이"], unit:"count", baseQty:1, protein:1, carbs:5, sugar:3, fat:0.5, kcal:30, gramsPerServing:60 },
  { cat:"반찬·야채", key:"부추무침", aliases:["부추무침","부추겉절이"], unit:"count", baseQty:1, protein:2, carbs:5, sugar:2, fat:3, kcal:55, gramsPerServing:60 },
  { cat:"반찬·야채", key:"명란젓", aliases:["명란젓","명란"], unit:"count", baseQty:1, protein:6, carbs:1, sugar:0, fat:2, kcal:45, gramsPerServing:20 },
  { cat:"반찬·야채", key:"새우젓", aliases:["새우젓"], unit:"count", baseQty:1, protein:3, carbs:0.5, sugar:0, fat:0.3, kcal:15, gramsPerServing:15 },
  { cat:"반찬·야채", key:"두부부침", aliases:["두부부침","두부구이","부친두부"], unit:"count", baseQty:1, protein:11, carbs:5, sugar:1, fat:10, kcal:160, gramsPerServing:120 },
  { cat:"반찬·야채", key:"호박전", aliases:["호박전","애호박전"], unit:"count", baseQty:1, protein:3, carbs:12, sugar:3, fat:8, kcal:130, gramsPerServing:80 },
  { cat:"반찬·야채", key:"동그랑땡", aliases:["동그랑땡","완자전"], unit:"count", baseQty:1, protein:9, carbs:8, sugar:2, fat:11, kcal:165, gramsPerServing:70 },
  // 고등어구이 — 구운 살 100g당 약 227kcal(P22 F15). 식당 정식 1토막은 반마리, 먹는 살 약 150g
  { cat:"반찬·야채", key:"간장게장", aliases:["간장게장","게장"], unit:"count", baseQty:1, gramsPerServing:160, servingName:"1마리", protein:27, carbs:8, sugar:4, fat:3, kcal:167 },
  { cat:"반찬·야채", key:"양념게장", aliases:["양념게장","양념꽃게장"], unit:"count", baseQty:1, gramsPerServing:135, servingName:"1마리", protein:18, carbs:9, sugar:6, fat:6, kcal:160 },
  { cat:"반찬·야채", key:"고등어구이", aliases:["고등어구이","고등어 구이","고등어구이 반마리","고등어구이 1토막","고갈비"], unit:"count", baseQty:1, gramsPerServing:150, servingName:"1토막(반마리)", protein:33, carbs:0, sugar:0, fat:23, kcal:340 },
  { cat:"반찬·야채", key:"고등어구이 1마리", aliases:["고등어구이 1마리","고등어구이 한마리","고등어 한마리"], unit:"count", baseQty:1, gramsPerServing:300, servingName:"1마리", protein:66, carbs:0, sugar:0, fat:45, kcal:670 },
  { cat:"반찬·야채", key:"순살고등어구이", aliases:["순살고등어구이","순살 고등어구이","순살고등어","순살 고등어"], unit:"count", baseQty:1, gramsPerServing:90, servingName:"1장", protein:20, carbs:0, sugar:0, fat:14, kcal:205 },
  { cat:"반찬·야채", key:"갈치구이", aliases:["갈치구이"], unit:"count", baseQty:1, protein:20, carbs:0, sugar:0, fat:9, kcal:165, gramsPerServing:100 },
  { cat:"반찬·야채", key:"조기구이", aliases:["조기구이","굴비"], unit:"count", baseQty:1, protein:20, carbs:0, sugar:0, fat:5, kcal:130, gramsPerServing:90 },
  { cat:"반찬·야채", key:"삼치구이", aliases:["삼치구이"], unit:"count", baseQty:1, protein:21, carbs:0, sugar:0, fat:12, kcal:195, gramsPerServing:100 },
  { cat:"반찬·야채", key:"취나물", aliases:["취나물"], unit:"count", baseQty:1, protein:2, carbs:5, sugar:1, fat:3, kcal:55, gramsPerServing:60 },
  { cat:"반찬·야채", key:"냉이무침", aliases:["냉이","냉이무침"], unit:"count", baseQty:1, protein:2, carbs:5, sugar:1, fat:3, kcal:55, gramsPerServing:60 },
  { cat:"반찬·야채", key:"달래무침", aliases:["달래","달래무침"], unit:"count", baseQty:1, protein:2, carbs:5, sugar:2, fat:3, kcal:55, gramsPerServing:50 },
  { cat:"반찬·야채", key:"더덕무침", aliases:["더덕","더덕무침"], unit:"count", baseQty:1, protein:2, carbs:12, sugar:5, fat:3, kcal:85, gramsPerServing:60 },
  { cat:"반찬·야채", key:"열무김치", aliases:["열무김치","열무"], unit:"count", baseQty:1, protein:1, carbs:4, sugar:2, fat:0.3, kcal:25, gramsPerServing:60 },
  { cat:"반찬·야채", key:"백김치", aliases:["백김치"], unit:"count", baseQty:1, protein:1, carbs:4, sugar:2, fat:0.2, kcal:22, gramsPerServing:60 },
  { cat:"반찬·야채", key:"콩자반", aliases:["콩자반","콩조림"], unit:"count", baseQty:1, protein:7, carbs:15, sugar:8, fat:4, kcal:125, gramsPerServing:50 },
  { cat:"반찬·야채", key:"소세지야채볶음", aliases:["소세지야채볶음","소시지야채볶음"], unit:"count", baseQty:1, protein:8, carbs:9, sugar:4, fat:12, kcal:175, gramsPerServing:90 },
  { cat:"반찬·야채", key:"스팸구이", aliases:["스팸구이"], unit:"count", baseQty:1, protein:7, carbs:1, sugar:0, fat:14, kcal:155, gramsPerServing:50 },
  { cat:"반찬·야채", key:"참치마요", aliases:["참치마요","참치마요네즈"], unit:"count", baseQty:1, protein:12, carbs:3, sugar:1, fat:14, kcal:185, gramsPerServing:70 },
  { cat:"반찬·야채", key:"계란장조림", aliases:["계란장조림","달걀장조림"], unit:"count", baseQty:1, protein:12, carbs:5, sugar:3, fat:9, kcal:150, gramsPerServing:100 },

  // ---- 면류 (1인분 기준) ----
  { cat:"면류", key:"물냉면", aliases:["물냉면"], unit:"count", baseQty:1, protein:14, carbs:85, sugar:14, fat:5, kcal:460 },
  { cat:"면류", key:"비빔냉면", aliases:["비빔냉면"], unit:"count", baseQty:1, protein:14, carbs:90, sugar:20, fat:6, kcal:500 },
  { cat:"면류", key:"콩국수", aliases:["콩국수"], unit:"count", baseQty:1, protein:22, carbs:80, sugar:8, fat:16, kcal:560 },
  { cat:"면류", key:"막국수", aliases:["막국수"], unit:"count", baseQty:1, protein:12, carbs:78, sugar:12, fat:6, kcal:440 },
  { cat:"면류", key:"짜장라면", aliases:["짜장라면","짜파게티"], unit:"count", baseQty:1, gramsPerServing:140, servingName:"1봉", protein:11, carbs:97, sugar:6, fat:20, kcal:610 },
  { cat:"면류", key:"비빔면", aliases:["비빔면","팔도비빔면"], unit:"count", baseQty:1, gramsPerServing:130, servingName:"1봉", protein:9, carbs:80, sugar:14, fat:14, kcal:520 },
  { cat:"면류", key:"쫄쫄이국수", aliases:["잔치쫄면"], unit:"count", baseQty:1, protein:10, carbs:82, sugar:12, fat:6, kcal:440 },
  { cat:"면류", key:"파스타 크림", aliases:["크림파스타","까르보나라"], unit:"count", baseQty:1, gramsPerServing:400, protein:20, carbs:75, sugar:8, fat:32, kcal:720 },
  { cat:"면류", key:"파스타 토마토", aliases:["토마토파스타","아라비아타"], unit:"count", baseQty:1, gramsPerServing:400, protein:16, carbs:82, sugar:12, fat:14, kcal:560 },
  { cat:"면류", key:"파스타 오일", aliases:["오일파스타","알리오올리오"], unit:"count", baseQty:1, gramsPerServing:400, protein:14, carbs:78, sugar:4, fat:20, kcal:580 },
  { cat:"면류", key:"라자냐", aliases:["라자냐"], unit:"count", baseQty:1, gramsPerServing:350, protein:24, carbs:55, sugar:10, fat:28, kcal:600 },
  { cat:"면류", key:"국수전골", aliases:["국수전골","멸치국수"], unit:"count", baseQty:1, protein:13, carbs:76, sugar:4, fat:6, kcal:420 },
  { cat:"면류", key:"마카로니", aliases:["마카로니","마카로니샐러드"], unit:"count", baseQty:1, protein:12, carbs:71, sugar:3, fat:1.5, kcal:350, gramsPerServing:100 },
  { cat:"면류", key:"펜네파스타", aliases:["펜네","펜네파스타"], unit:"count", baseQty:1, protein:17, carbs:75, sugar:6, fat:18, kcal:560, gramsPerServing:300 },
  { cat:"면류", key:"봉골레파스타", aliases:["봉골레","봉골레파스타"], unit:"count", baseQty:1, protein:20, carbs:68, sugar:4, fat:16, kcal:490, gramsPerServing:350 },
  { cat:"면류", key:"로제파스타", aliases:["로제파스타","로제"], unit:"count", baseQty:1, protein:20, carbs:72, sugar:8, fat:26, kcal:600, gramsPerServing:350 },
  { cat:"면류", key:"짬뽕라면", aliases:["짬뽕라면"], unit:"count", baseQty:1, protein:10, carbs:78, sugar:5, fat:16, kcal:500, gramsPerServing:550 },
  { cat:"면류", key:"볶음면", aliases:["볶음면","불닭볶음면"], unit:"count", baseQty:1, protein:10, carbs:80, sugar:6, fat:17, kcal:530, gramsPerServing:140 },
  { cat:"면류", key:"컵우동", aliases:["컵우동"], unit:"count", baseQty:1, protein:8, carbs:55, sugar:4, fat:12, kcal:350, gramsPerServing:250 },
  { cat:"면류", key:"스파게티 미트소스", aliases:["미트소스파스타","볼로네제"], unit:"count", baseQty:1, protein:22, carbs:74, sugar:10, fat:18, kcal:550, gramsPerServing:350 },

  // ---- 국·탕 (1인분 기준) ----
  { cat:"국·탕", key:"미역국", aliases:["미역국"], unit:"count", baseQty:1, protein:8, carbs:10, sugar:2, fat:6, kcal:130 },
  { cat:"국·탕", key:"북엇국", aliases:["북엇국","북어국"], unit:"count", baseQty:1, protein:14, carbs:8, sugar:1, fat:5, kcal:140 },
  { cat:"국·탕", key:"콩나물국", aliases:["콩나물국"], unit:"count", baseQty:1, protein:5, carbs:8, sugar:2, fat:2, kcal:70 },
  { cat:"국·탕", key:"순댓국", aliases:["순댓국","순대국밥"], unit:"count", baseQty:1, protein:28, carbs:50, sugar:3, fat:22, kcal:520, gramsPerServing:700 },
  { cat:"국·탕", key:"육개장", aliases:["육개장"], unit:"count", baseQty:1, protein:24, carbs:45, sugar:3, fat:18, kcal:450, gramsPerServing:600 },
  { cat:"국·탕", key:"추어탕", aliases:["추어탕"], unit:"count", baseQty:1, protein:26, carbs:40, sugar:3, fat:15, kcal:420, gramsPerServing:600 },
  { cat:"국·탕", key:"곰탕", aliases:["곰탕"], unit:"count", baseQty:1, protein:26, carbs:48, sugar:1, fat:12, kcal:410, gramsPerServing:600 },
  { cat:"국·탕", key:"떡만둣국", aliases:["떡만둣국","만둣국"], unit:"count", baseQty:1, protein:16, carbs:82, sugar:3, fat:12, kcal:520, gramsPerServing:700 },
  { cat:"국·탕", key:"김치콩나물국", aliases:["김치국","콩나물해장국"], unit:"count", baseQty:1, protein:6, carbs:10, sugar:2, fat:3, kcal:90 },
  { cat:"국·탕", key:"된장국", aliases:["된장국"], unit:"count", baseQty:1, protein:8, carbs:10, sugar:3, fat:5, kcal:110 },
  { cat:"국·탕", key:"미소된장국", aliases:["미소국","미소된장국"], unit:"count", baseQty:1, gramsPerServing:200, protein:5, carbs:6, sugar:2, fat:2, kcal:60 },
  { cat:"국·탕", key:"어묵탕", aliases:["어묵탕","오뎅탕"], unit:"count", baseQty:1, protein:14, carbs:20, sugar:4, fat:6, kcal:200 },
  { cat:"국·탕", key:"매운탕", aliases:["매운탕","생선매운탕"], unit:"count", baseQty:1, protein:28, carbs:15, sugar:3, fat:10, kcal:280 },
  { cat:"국·탕", key:"동태탕", aliases:["동태탕","동태찌개"], unit:"count", baseQty:1, protein:26, carbs:12, sugar:2, fat:6, kcal:220 },
  { cat:"국·탕", key:"닭곰탕", aliases:["닭곰탕","닭개장"], unit:"count", baseQty:1, protein:28, carbs:40, sugar:2, fat:12, kcal:400, gramsPerServing:600 },

  // ---- 고기·구이 (1인분 150g 기준) ----
  { cat:"고기·구이", key:"갈매기살", aliases:["갈매기살"], unit:"count", baseQty:1, protein:32, carbs:1, sugar:0, fat:22, kcal:340 },
  { cat:"고기·구이", key:"양념갈비", aliases:["양념갈비","돼지갈비"], unit:"count", baseQty:1, gramsPerServing:200, protein:28, carbs:20, sugar:14, fat:32, kcal:470 },
  { cat:"고기·구이", key:"등심스테이크", aliases:["등심스테이크","스테이크"], unit:"count", baseQty:1, gramsPerServing:200, protein:38, carbs:3, sugar:0, fat:28, kcal:430 },
  { cat:"고기·구이", key:"안심스테이크", aliases:["안심스테이크"], unit:"count", baseQty:1, gramsPerServing:180, protein:40, carbs:2, sugar:0, fat:18, kcal:340 },
  { cat:"고기·구이", key:"닭갈비(구이 1인분)", aliases:["닭갈비 구이"], unit:"count", baseQty:1, gramsPerServing:250, protein:32, carbs:12, sugar:8, fat:16, kcal:340 },
  { cat:"고기·구이", key:"오리구이", aliases:["오리구이","훈제오리"], unit:"count", baseQty:1, protein:28, carbs:2, sugar:0, fat:30, kcal:400 },
  { cat:"고기·구이", key:"닭볶음탕", aliases:["닭볶음탕","닭도리탕"], unit:"count", baseQty:1, gramsPerServing:400, protein:35, carbs:30, sugar:12, fat:22, kcal:480 },
  { cat:"고기·구이", key:"안동찜닭", aliases:["안동찜닭"], unit:"count", baseQty:1, gramsPerServing:450, protein:34, carbs:55, sugar:20, fat:16, kcal:520 },
  { cat:"고기·구이", key:"닭한마리", aliases:["닭한마리"], unit:"count", baseQty:1, gramsPerServing:500, protein:40, carbs:35, sugar:4, fat:18, kcal:480 },
  { cat:"고기·구이", key:"닭발", aliases:["닭발"], unit:"count", baseQty:1, gramsPerServing:200, protein:20, carbs:15, sugar:8, fat:14, kcal:280 },
  { cat:"고기·구이", key:"불닭", aliases:["불닭","숯불닭갈비"], unit:"count", baseQty:1, gramsPerServing:250, protein:30, carbs:18, sugar:10, fat:18, kcal:360 },

  // ---- 과일 (1회분 기준) ----
  { cat:"과일", key:"딸기", aliases:["딸기"], unit:"count", baseQty:1, gramsPerServing:150, servingName:"10알쯤", protein:1, carbs:12, sugar:8, fat:0.3, kcal:50 },
  { cat:"과일", key:"포도", aliases:["포도"], unit:"count", baseQty:1, gramsPerServing:200, servingName:"½송이(캠벨 30알쯤)", protein:1.2, carbs:31, sugar:30, fat:0.4, kcal:120 },
  { cat:"과일", key:"블루베리", aliases:["블루베리"], unit:"count", baseQty:1, gramsPerServing:100, servingName:"⅔컵(한 줌 반)", protein:0.7, carbs:14.5, sugar:10, fat:0.3, kcal:57 },
  { cat:"과일", key:"오렌지", aliases:["오렌지"], unit:"count", baseQty:1, gramsPerServing:140, servingName:"1개(중·과육)", protein:1.3, carbs:16.5, sugar:13, fat:0.2, kcal:66 },
  { cat:"과일", key:"귤", aliases:["귤"], unit:"count", baseQty:1, gramsPerServing:80, servingName:"1개(중)", protein:0.5, carbs:9, sugar:7, fat:0.1, kcal:37 },
  { cat:"과일", key:"참외", aliases:["참외"], unit:"count", baseQty:1, gramsPerServing:300, servingName:"1개(중·씨 포함 과육)", protein:1.5, carbs:22, sugar:19, fat:0.3, kcal:93 },
  { cat:"과일", key:"수박", aliases:["수박"], unit:"count", baseQty:1, gramsPerServing:300, servingName:"큰 삼각 1조각", protein:1, carbs:22, sugar:18, fat:0.3, kcal:86 },
  { cat:"과일", key:"키위", aliases:["키위"], unit:"count", baseQty:1, gramsPerServing:80, servingName:"1개", protein:1, carbs:11, sugar:7, fat:0.4, kcal:46 },
  { cat:"과일", key:"배", aliases:["배(과일)"], unit:"count", baseQty:1, gramsPerServing:300, servingName:"½개", protein:0.9, carbs:34, sugar:28, fat:0.3, kcal:130 },
  { cat:"과일", key:"복숭아", aliases:["복숭아"], unit:"count", baseQty:1, gramsPerServing:200, servingName:"1개(중)", protein:1.8, carbs:19, sugar:16.5, fat:0.5, kcal:78 },
  { cat:"과일", key:"망고", aliases:["망고"], unit:"count", baseQty:1, gramsPerServing:165, servingName:"½개(과육)", protein:1.4, carbs:25, sugar:22.5, fat:0.6, kcal:100 },
  { cat:"과일", key:"파인애플", aliases:["파인애플"], unit:"count", baseQty:1, gramsPerServing:150, servingName:"한 컵(조각 8개쯤)", protein:0.8, carbs:19.5, sugar:15, fat:0.2, kcal:75 },
  { cat:"과일", key:"체리", aliases:["체리"], unit:"count", baseQty:1, gramsPerServing:100, servingName:"12알쯤", protein:1, carbs:16, sugar:13, fat:0.2, kcal:63 },
  { cat:"과일", key:"자두", aliases:["자두"], unit:"count", baseQty:1, gramsPerServing:70, servingName:"1개", protein:0.5, carbs:8, sugar:7, fat:0.2, kcal:30 },
  { cat:"과일", key:"감", aliases:["감","단감"], unit:"count", baseQty:1, gramsPerServing:150, servingName:"1개(단감 중)", protein:0.6, carbs:24, sugar:19, fat:0.3, kcal:100 },
  { cat:"과일", key:"멜론", aliases:["멜론"], unit:"count", baseQty:1, gramsPerServing:200, servingName:"큰 조각 2개(⅛통)", protein:1, carbs:14, sugar:13, fat:0.2, kcal:56 },
  { cat:"과일", key:"레몬", aliases:["레몬"], unit:"count", baseQty:1, gramsPerServing:60, servingName:"1개(과육·즙)", protein:0.6, carbs:5, sugar:1.5, fat:0.2, kcal:17 },
  { cat:"과일", key:"석류", aliases:["석류"], unit:"count", baseQty:1, gramsPerServing:150, servingName:"½개(알맹이)", protein:1.7, carbs:19, sugar:14, fat:1.2, kcal:83 },
  { cat:"과일", key:"자몽", aliases:["자몽"], unit:"count", baseQty:1, gramsPerServing:123, servingName:"½개(과육)", protein:1, carbs:13, sugar:11, fat:0.2, kcal:52 },

  // ---- 술·안주 ----
  { cat:"술·안주", key:"맥주", aliases:["맥주","캔맥주","병맥주","생맥주","생맥","카스","테라","켈리","크러시","클라우드","하이트","아사히","하이네켄","칭따오","칭다오","호가든","기네스","코로나","버드와이저","스텔라","산미구엘"], not:/카스(?:테라|타드|텔라)|테라스|스텔라떼/, unit:"count", baseQty:1, gramsPerServing:500, servingName:"1캔·1잔", protein:1.6, carbs:15, sugar:0, fat:0, kcal:200, vol:BEER },
  { cat:"술·안주", key:"라이트맥주", aliases:["라이트맥주","라이트 맥주","카스 라이트","테라 라이트","카스라이트","테라라이트"], unit:"count", baseQty:1, gramsPerServing:500, servingName:"1캔", protein:1, carbs:3, sugar:0, fat:0, kcal:125, vol:BEER },
  { cat:"술·안주", key:"소주", aliases:["소주","참이슬","진로","처음처럼","새로","한라산","좋은데이","일품진로","화요"], not:/새로(?:운|나온|산|\s*출시)|화요일/, unit:"count", baseQty:1, gramsPerServing:50, servingName:"1잔", protein:0, carbs:0, sugar:0, fat:0, kcal:46, vol:SOJU },
  { cat:"술·안주", key:"막걸리", aliases:["막걸리","동동주","탁주"], unit:"count", baseQty:1, servingName:"1잔", gramsPerServing:200, protein:1.5, carbs:8, sugar:5, fat:0, kcal:92, vol:MAK },
  { cat:"술·안주", key:"와인", aliases:["와인"], unit:"count", baseQty:1, servingName:"1잔", gramsPerServing:150, protein:0.1, carbs:4, sugar:1, fat:0, kcal:125, vol:{ "병":750, "잔|컵":150 } },
  { cat:"술·안주", key:"하이볼", aliases:["하이볼"], unit:"count", baseQty:1, servingName:"1잔", gramsPerServing:300, protein:0, carbs:8, sugar:6, fat:0, kcal:120, vol:{ "잔|컵":300, "캔":400 } },
  { cat:"술·안주", key:"위스키", aliases:["위스키","의스키","양주","버번","스카치","잭다니엘","짐빔","조니워커","발렌타인","산토리위스키","글렌피딕","맥캘란","제임슨"], unit:"count", baseQty:1, gramsPerServing:40, servingName:"1잔", protein:0, carbs:0, sugar:0, fat:0, kcal:89, vol:SPIRIT },
  { cat:"술·안주", key:"보드카", aliases:["보드카","보드가","앱솔루트","스미노프","그레이구스"], unit:"count", baseQty:1, gramsPerServing:40, servingName:"1잔", protein:0, carbs:0, sugar:0, fat:0, kcal:89, vol:SPIRIT },
  { cat:"술·안주", key:"럼주", aliases:["럼주","럼","화이트럼","다크럼","바카디","캡틴모건"], unit:"count", baseQty:1, gramsPerServing:40, servingName:"1잔", protein:0, carbs:0, sugar:0, fat:0, kcal:89, vol:SPIRIT },
  { cat:"술·안주", key:"데킬라", aliases:["데킬라","테킬라","호세쿠엘보","패트론"], unit:"count", baseQty:1, gramsPerServing:40, servingName:"1잔", protein:0, carbs:0, sugar:0, fat:0, kcal:89, vol:SPIRIT },
  { cat:"술·안주", key:"진", aliases:["진","드라이진","봄베이","탱커레이","헨드릭스"], unit:"count", baseQty:1, gramsPerServing:40, servingName:"1잔", protein:0, carbs:0, sugar:0, fat:0, kcal:89, vol:SPIRIT },
  { cat:"술·안주", key:"브랜디·꼬냑", aliases:["브랜디","꼬냑","코냑","헤네시","레미마틴"], unit:"count", baseQty:1, gramsPerServing:40, servingName:"1잔", protein:0, carbs:0, sugar:0, fat:0, kcal:89, vol:SPIRIT },
  { cat:"술·안주", key:"예거마이스터", aliases:["예거마이스터","예거"], unit:"count", baseQty:1, gramsPerServing:40, servingName:"1잔", protein:0, carbs:6, sugar:6, fat:0, kcal:101, vol:SPIRIT },
  { cat:"술·안주", key:"깔루아", aliases:["깔루아","칼루아","커피리큐르"], unit:"count", baseQty:1, gramsPerServing:40, servingName:"1잔", protein:0, carbs:17, sugar:17, fat:0, kcal:120, vol:SPIRIT },
  { cat:"술·안주", key:"베일리스", aliases:["베일리스"], unit:"count", baseQty:1, gramsPerServing:40, servingName:"1잔", protein:1.2, carbs:10, sugar:8, fat:5.2, kcal:131, vol:SPIRIT },
  { cat:"술·안주", key:"말리부", aliases:["말리부","코코넛럼"], unit:"count", baseQty:1, gramsPerServing:40, servingName:"1잔", protein:0, carbs:8, sugar:8, fat:0, kcal:78, vol:SPIRIT },
  { cat:"술·안주", key:"잭콕·럼콕", aliases:["잭콕","럼콕","위스키콜라","위스키 콜라"], unit:"count", baseQty:1, gramsPerServing:250, servingName:"1잔", protein:0, carbs:21, sugar:21, fat:0, kcal:173, vol:{ "잔|컵":250 } },
  { cat:"술·안주", key:"제로 잭콕", aliases:["제로 잭콕","잭콕 제로","제로콜라 잭콕"], unit:"count", baseQty:1, gramsPerServing:250, servingName:"1잔", protein:0, carbs:0, sugar:0, fat:0, kcal:89, vol:{ "잔|컵":250 } },
  { cat:"술·안주", key:"깔루아밀크", aliases:["깔루아밀크","깔루아 밀크","칼루아밀크"], unit:"count", baseQty:1, gramsPerServing:180, servingName:"1잔", protein:4, carbs:23, sugar:23, fat:4, kcal:200, vol:{ "잔|컵":180 } },
  // 술 — 칼로리 대부분이 알코올이라 탄단지 합과 안 맞는 게 정상. vol = 병·캔·잔 한 개의 ml
  { cat:"술·안주", key:"캔하이볼", aliases:["캔하이볼","하이볼캔"], unit:"count", baseQty:1, gramsPerServing:400, servingName:"1캔(평균)", protein:0, carbs:18, sugar:17.5, fat:0, kcal:252, vol:{ "캔":400 } },
  { cat:"술·안주", key:"제로 캔하이볼", aliases:["제로 캔하이볼","제로캔하이볼","제로슈거 캔하이볼","제로슈거 하이볼"], unit:"count", baseQty:1, gramsPerServing:400, servingName:"1캔(평균)", protein:0, carbs:1, sugar:0, fat:0, kcal:190, vol:{ "캔":400 } },
  { cat:"술·안주", key:"탄산수 하이볼", aliases:["탄산수 하이볼","제로 하이볼","제로하이볼","토닉제로 하이볼"], unit:"count", baseQty:1, gramsPerServing:300, servingName:"1잔(위스키 30ml)", protein:0, carbs:0, sugar:0, fat:0, kcal:67, vol:{ "잔|컵":300 } },
  { cat:"술·안주", key:"밤막걸리", aliases:["밤막걸리","알밤막걸리"], unit:"count", baseQty:1, gramsPerServing:750, servingName:"1병", protein:4, carbs:37, sugar:30, fat:0, kcal:400, vol:MAK },
  { cat:"술·안주", key:"백세주", aliases:["백세주"], unit:"count", baseQty:1, gramsPerServing:375, servingName:"1병", protein:1, carbs:9, sugar:6, fat:0, kcal:305, vol:{ "병":375, "잔":50 } },
  { cat:"술·안주", key:"매화수·매실주", aliases:["매화수","매실주","매취순","설중매"], unit:"count", baseQty:1, gramsPerServing:300, servingName:"1병", protein:0, carbs:30, sugar:28, fat:0, kcal:320, vol:{ "병":300, "잔":50 } },
  { cat:"술·안주", key:"복분자주", aliases:["복분자주","복분자"], unit:"count", baseQty:1, gramsPerServing:375, servingName:"1병", protein:0.5, carbs:40, sugar:36, fat:0, kcal:440, vol:{ "병":375, "잔":50 } },
  { cat:"술·안주", key:"스파클링와인", aliases:["스파클링와인","스파클링 와인","샴페인","모스카토"], unit:"count", baseQty:1, gramsPerServing:150, servingName:"1잔", protein:0.2, carbs:5, sugar:4, fat:0, kcal:120, vol:{ "병":750, "잔|컵":150 } },
  { cat:"술·안주", key:"진토닉", aliases:["진토닉","보드카토닉"], unit:"count", baseQty:1, gramsPerServing:250, servingName:"1잔", protein:0, carbs:15, sugar:15, fat:0, kcal:160, vol:{ "잔|컵":250 } },
  { cat:"술·안주", key:"예거밤", aliases:["예거밤"], unit:"count", baseQty:1, gramsPerServing:170, servingName:"1잔", protein:0, carbs:19, sugar:18, fat:0, kcal:170, vol:{ "잔|컵":170 } },
  { cat:"술·안주", key:"연태고량주", aliases:["연태고량주","연태"], unit:"count", baseQty:1, gramsPerServing:250, servingName:"1병", protein:0, carbs:0, sugar:0, fat:0, kcal:470, vol:{ "병":250, "잔":30 } },
  { cat:"술·안주", key:"이과두주", aliases:["이과두주"], unit:"count", baseQty:1, gramsPerServing:125, servingName:"1병", protein:0, carbs:0, sugar:0, fat:0, kcal:387, vol:{ "병":125, "잔":30 } },
  { cat:"술·안주", key:"골뱅이무침", aliases:["골뱅이무침","골뱅이"], unit:"count", baseQty:1, gramsPerServing:300, protein:20, carbs:25, sugar:10, fat:6, kcal:250 },
  { cat:"술·안주", key:"노가리", aliases:["노가리"], unit:"count", baseQty:1, gramsPerServing:30, protein:18, carbs:2, sugar:0, fat:2, kcal:100 },
  { cat:"술·안주", key:"마른오징어", aliases:["마른오징어","오징어채안주"], unit:"count", baseQty:1, gramsPerServing:30, protein:20, carbs:3, sugar:0, fat:2, kcal:110 },
  { cat:"술·안주", key:"먹태", aliases:["먹태","황태채"], unit:"count", baseQty:1, gramsPerServing:30, protein:22, carbs:2, sugar:0, fat:1, kcal:110 },
  { cat:"술·안주", key:"나초", aliases:["나초"], unit:"count", baseQty:1, gramsPerServing:85, protein:8, carbs:45, sugar:3, fat:24, kcal:420 },
  { cat:"술·안주", key:"치즈스틱", aliases:["치즈스틱","모짜렐라스틱"], unit:"count", baseQty:1, gramsPerServing:60, protein:6, carbs:15, sugar:1, fat:10, kcal:180 },
  { cat:"술·안주", key:"닭똥집", aliases:["닭똥집","똥집"], unit:"count", baseQty:1, gramsPerServing:200, protein:24, carbs:8, sugar:1, fat:14, kcal:250 },
  { cat:"술·안주", key:"오돌뼈", aliases:["오돌뼈"], unit:"count", baseQty:1, gramsPerServing:250, protein:22, carbs:15, sugar:10, fat:20, kcal:340 },
  { cat:"술·안주", key:"청하", aliases:["청하"], unit:"count", baseQty:1, servingName:"1병", protein:0, carbs:8, sugar:8, fat:0, kcal:245, gramsPerServing:300, vol:{ "병":300, "잔":50 } },
  { cat:"술·안주", key:"사케", aliases:["사케","정종"], unit:"count", baseQty:1, servingName:"1도쿠리", protein:0.5, carbs:9, sugar:3, fat:0, kcal:200, gramsPerServing:180, vol:{ "병":720, "잔":50, "도쿠리|도꾸리":180 } },
  { cat:"술·안주", key:"고량주", aliases:["고량주","빼갈"], unit:"count", baseQty:1, servingName:"작은 병", protein:0, carbs:0, sugar:0, fat:0, kcal:230, gramsPerServing:100, vol:{ "잔":30 } },
  { cat:"술·안주", key:"칵테일", aliases:["칵테일","모히토"], unit:"count", baseQty:1, protein:0, carbs:20, sugar:18, fat:0, kcal:200, gramsPerServing:250 },
  { cat:"술·안주", key:"과일소주", aliases:["과일소주","순하리","자몽에이슬","청포도에이슬","자두에이슬","복숭아에이슬","자몽이슬","청포도이슬","청포도소주","자몽소주"], unit:"count", baseQty:1, gramsPerServing:360, servingName:"1병", protein:0, carbs:32, sugar:30, fat:0, kcal:385, vol:SOJU },
  { cat:"술·안주", key:"논알콜맥주", aliases:["논알콜맥주","무알콜맥주","논알콜 맥주","무알콜 맥주","논알코올맥주","하이트제로","카스 0.0","카스0.0","카스 제로"], unit:"count", baseQty:1, servingName:"1캔", protein:0.8, carbs:12, sugar:6, fat:0, kcal:60, gramsPerServing:350, vol:{ "캔|병":350 } },
  { cat:"술·안주", key:"쥐포", aliases:["쥐포"], unit:"count", baseQty:1, protein:15, carbs:12, sugar:6, fat:1.5, kcal:125, gramsPerServing:35 },
  { cat:"술·안주", key:"먹태땅콩", aliases:["먹태땅콩","땅콩"], unit:"count", baseQty:1, protein:8, carbs:6, sugar:2, fat:14, kcal:175, gramsPerServing:30 },
  { cat:"술·안주", key:"소시지야채", aliases:["소시지야채","소세지구이"], unit:"count", baseQty:1, protein:12, carbs:10, sugar:5, fat:20, kcal:270, gramsPerServing:150 },
  { cat:"술·안주", key:"계란말이(안주)", aliases:["계란말이 안주"], unit:"count", baseQty:1, protein:16, carbs:4, sugar:2, fat:16, kcal:225, gramsPerServing:200 },
  { cat:"술·안주", key:"두부김치", aliases:["두부김치"], unit:"count", baseQty:1, protein:16, carbs:12, sugar:5, fat:14, kcal:240, gramsPerServing:250 },
  { cat:"술·안주", key:"파전", aliases:["파전","해물파전"], unit:"count", baseQty:1, protein:12, carbs:40, sugar:4, fat:18, kcal:370, gramsPerServing:250 },
  { cat:"술·안주", key:"김치전", aliases:["김치전"], unit:"count", baseQty:1, protein:8, carbs:38, sugar:5, fat:16, kcal:330, gramsPerServing:220 },
  { cat:"술·안주", key:"감자전", aliases:["감자전"], unit:"count", baseQty:1, protein:5, carbs:40, sugar:2, fat:14, kcal:300, gramsPerServing:220 },
  { cat:"술·안주", key:"육회", aliases:["육회"], unit:"count", baseQty:1, protein:22, carbs:6, sugar:3, fat:8, kcal:180, gramsPerServing:150 },
  { cat:"술·안주", key:"연어샐러드(안주)", aliases:["연어샐러드 안주"], unit:"count", baseQty:1, protein:20, carbs:8, sugar:4, fat:14, kcal:240, gramsPerServing:200 },
  { cat:"술·안주", key:"어묵탕(안주)", aliases:["어묵탕 안주"], unit:"count", baseQty:1, protein:12, carbs:18, sugar:6, fat:8, kcal:190, gramsPerServing:400 },
  { cat:"술·안주", key:"番데기", aliases:["번데기"], unit:"count", baseQty:1, protein:12, carbs:4, sugar:0, fat:5, kcal:105, gramsPerServing:80 },
  { cat:"술·안주", key:"계란찜(안주)", aliases:["계란찜 안주"], unit:"count", baseQty:1, protein:14, carbs:4, sugar:2, fat:10, kcal:165, gramsPerServing:250 },
  { cat:"술·안주", key:"치킨무", aliases:["치킨무"], unit:"count", baseQty:1, protein:0.3, carbs:4, sugar:3, fat:0, kcal:18, gramsPerServing:60 },

  // ---- 디저트 (1개/1조각 기준) ----
  { cat:"디저트", key:"조각케이크", aliases:["케이크","조각케이크"], unit:"count", baseQty:1, protein:5, carbs:45, sugar:32, fat:18, kcal:360 },
  { cat:"디저트", key:"티라미수", aliases:["티라미수"], unit:"count", baseQty:1, protein:6, carbs:40, sugar:28, fat:22, kcal:400 },
  { cat:"디저트", key:"치즈케이크", aliases:["치즈케이크"], unit:"count", baseQty:1, protein:7, carbs:35, sugar:26, fat:24, kcal:400 },
  { cat:"디저트", key:"도넛", aliases:["도넛","꽈배기","도넛꽈배기","도넛빵"], unit:"count", baseQty:1, gramsPerServing:70, protein:4, carbs:35, sugar:18, fat:16, kcal:300 },
  { cat:"디저트", key:"와플", aliases:["와플"], unit:"count", baseQty:1, protein:7, carbs:45, sugar:18, fat:16, kcal:370 },
  { cat:"디저트", key:"츄러스", aliases:["츄러스"], unit:"count", baseQty:1, gramsPerServing:70, protein:3, carbs:30, sugar:12, fat:14, kcal:260 },
  { cat:"디저트", key:"빙수", aliases:["빙수","팥빙수"], unit:"count", baseQty:1, gramsPerServing:400, protein:8, carbs:90, sugar:60, fat:12, kcal:500 },
  { cat:"디저트", key:"젤라또", aliases:["젤라또","아이스크림컵"], unit:"count", baseQty:1, protein:4, carbs:30, sugar:26, fat:10, kcal:230 },
  { cat:"디저트", key:"에그타르트", aliases:["에그타르트"], unit:"count", baseQty:1, gramsPerServing:60, protein:4, carbs:24, sugar:12, fat:12, kcal:220 },
  { cat:"디저트", key:"푸딩", aliases:["푸딩"], unit:"count", baseQty:1, protein:4, carbs:25, sugar:22, fat:6, kcal:170 },
  { cat:"디저트", key:"떡", aliases:["떡","백설기","시루떡"], unit:"count", baseQty:1, gramsPerServing:100, servingName:"1인분", protein:3, carbs:45, sugar:12, fat:1, kcal:200 },
  { cat:"디저트", key:"꿀떡", aliases:["꿀떡"], unit:"count", baseQty:1, gramsPerServing:100, servingName:"1인분", protein:2, carbs:40, sugar:18, fat:2, kcal:190 },
  { cat:"디저트", key:"인절미", aliases:["인절미"], unit:"count", baseQty:1, gramsPerServing:100, servingName:"1인분", protein:4, carbs:42, sugar:10, fat:4, kcal:220 },
  { cat:"디저트", key:"마들렌", aliases:["마들렌"], unit:"count", baseQty:1, protein:3, carbs:25, sugar:14, fat:10, kcal:210, gramsPerServing:50 },
  { cat:"디저트", key:"휘낭시에", aliases:["휘낭시에"], unit:"count", baseQty:1, protein:3, carbs:22, sugar:13, fat:12, kcal:210, gramsPerServing:45 },
  { cat:"디저트", key:"스콘", aliases:["스콘"], unit:"count", baseQty:1, protein:6, carbs:40, sugar:10, fat:14, kcal:320, gramsPerServing:80 },
  { cat:"디저트", key:"브라우니", aliases:["브라우니"], unit:"count", baseQty:1, protein:5, carbs:40, sugar:28, fat:16, kcal:320, gramsPerServing:70 },
  { cat:"디저트", key:"쿠키", aliases:["쿠키","초코쿠키"], unit:"count", baseQty:1, protein:3, carbs:30, sugar:16, fat:11, kcal:230, gramsPerServing:50 },
  { cat:"디저트", key:"호두과자", aliases:["호두과자"], unit:"count", baseQty:1, protein:4, carbs:30, sugar:14, fat:8, kcal:210, gramsPerServing:70 },
  { cat:"디저트", key:"찹쌀떡", aliases:["찹쌀떡","모찌"], unit:"count", baseQty:1, protein:3, carbs:44, sugar:18, fat:1, kcal:200, gramsPerServing:90 },
  { cat:"디저트", key:"약식", aliases:["약식"], unit:"count", baseQty:1, protein:4, carbs:55, sugar:20, fat:5, kcal:280, gramsPerServing:120 },
  { cat:"디저트", key:"과일타르트", aliases:["과일타르트","타르트"], unit:"count", baseQty:1, protein:4, carbs:42, sugar:24, fat:14, kcal:310, gramsPerServing:110 },

  // ---- 아침식사 (기본재료로 분류, 1인분 기준) ----
  { cat:"기본재료", key:"스크램블에그", aliases:["스크램블에그","스크램블"], unit:"count", baseQty:1, gramsPerServing:120, protein:13, carbs:2, sugar:1, fat:15, kcal:200 },
  { cat:"기본재료", key:"아보카도토스트", aliases:["아보카도토스트"], unit:"count", baseQty:1, gramsPerServing:150, protein:10, carbs:30, sugar:4, fat:20, kcal:340 },
  { cat:"기본재료", key:"프렌치토스트", aliases:["프렌치토스트"], unit:"count", baseQty:1, gramsPerServing:130, protein:10, carbs:40, sugar:14, fat:14, kcal:330 },
  { cat:"기본재료", key:"팬케이크", aliases:["팬케이크","핫케이크"], unit:"count", baseQty:1, gramsPerServing:150, protein:8, carbs:55, sugar:20, fat:12, kcal:370 },
  { cat:"기본재료", key:"요거트볼", aliases:["요거트볼","그릭요거트볼"], unit:"count", baseQty:1, gramsPerServing:250, protein:18, carbs:35, sugar:20, fat:8, kcal:290 },
  { cat:"기본재료", key:"베이컨", aliases:["베이컨"], unit:"count", baseQty:1, gramsPerServing:35, protein:12, carbs:1, sugar:0, fat:14, kcal:170 },
  { cat:"기본재료", key:"소시지", aliases:["소시지","비엔나"], unit:"count", baseQty:1, gramsPerServing:40, protein:6, carbs:2, sugar:1, fat:9, kcal:110 },
  { cat:"기본재료", key:"햄", aliases:["햄","스팸"], unit:"count", baseQty:1, gramsPerServing:40, protein:7, carbs:2, sugar:1, fat:8, kcal:110 },
  { cat:"기본재료", key:"치즈오믈렛", aliases:["오믈렛","치즈오믈렛"], unit:"count", baseQty:1, gramsPerServing:150, protein:18, carbs:4, sugar:2, fat:20, kcal:270 },
  { cat:"기본재료", key:"곡물바", aliases:["곡물바","그래놀라바"], unit:"count", baseQty:1, gramsPerServing:40, protein:5, carbs:28, sugar:14, fat:7, kcal:190 },

  // ---- 추가 대표 메뉴 ----
  // 밥류
  { cat:"기본재료", key:"잡곡밥", aliases:["잡곡밥","오곡밥","혼합잡곡밥"], unit:"count", baseQty:1, gramsPerUnit:210, protein:7, carbs:63, sugar:1, fat:2, kcal:300 },
  { cat:"기본재료", key:"보리밥", aliases:["보리밥"], unit:"count", baseQty:1, gramsPerUnit:210, protein:6, carbs:62, sugar:1, fat:1.5, kcal:290 },
  { cat:"기본재료", key:"콩밥", aliases:["콩밥","서리태밥"], unit:"count", baseQty:1, gramsPerUnit:210, protein:9, carbs:60, sugar:1, fat:2.5, kcal:305 },
  { cat:"기본재료", key:"귀리밥", aliases:["귀리밥","오트밥"], unit:"count", baseQty:1, gramsPerUnit:210, protein:8, carbs:60, sugar:1, fat:3, kcal:300 },
  // 곱창·해물 볶음류
  { cat:"고기·구이", key:"낙곱새", aliases:["낙곱새","낙지곱창새우"], unit:"count", baseQty:1, gramsPerServing:450, protein:32, carbs:25, sugar:10, fat:24, kcal:480 },
  { cat:"고기·구이", key:"낙대창새우", aliases:["낙대창새우","낙지대창새우"], unit:"count", baseQty:1, gramsPerServing:450, protein:30, carbs:22, sugar:9, fat:34, kcal:560 },
  { cat:"고기·구이", key:"낙지볶음", aliases:["낙지볶음"], unit:"count", baseQty:1, gramsPerServing:250, protein:24, carbs:28, sugar:10, fat:12, kcal:340 },
  { cat:"고기·구이", key:"쭈꾸미볶음", aliases:["쭈꾸미볶음","주꾸미볶음","쭈꾸미"], unit:"count", baseQty:1, gramsPerServing:250, protein:26, carbs:26, sugar:11, fat:12, kcal:340 },
  { cat:"고기·구이", key:"대창구이", aliases:["대창","대창구이"], unit:"count", baseQty:1, protein:14, carbs:2, sugar:0, fat:48, kcal:520 },
  { cat:"고기·구이", key:"막창구이", aliases:["막창구이","막창"], unit:"count", baseQty:1, protein:16, carbs:2, sugar:0, fat:42, kcal:470 },
  { cat:"고기·구이", key:"곱창볶음", aliases:["곱창볶음"], unit:"count", baseQty:1, gramsPerServing:300, protein:22, carbs:18, sugar:8, fat:32, kcal:450 },
  { cat:"고기·구이", key:"소곱창구이", aliases:["소곱창","곱창구이"], unit:"count", baseQty:1, protein:20, carbs:4, sugar:1, fat:38, kcal:440 },
  { cat:"고기·구이", key:"양꼬치", aliases:["양꼬치"], unit:"count", baseQty:1, gramsPerServing:40, protein:9, carbs:2, sugar:0, fat:8, kcal:110 },
  { cat:"고기·구이", key:"닭꼬치", aliases:["닭꼬치"], unit:"count", baseQty:1, gramsPerServing:80, protein:12, carbs:8, sugar:6, fat:6, kcal:140 },
  { cat:"고기·구이", key:"삼겹살김치볶음", aliases:["삼겹살김치볶음","두루치기"], unit:"count", baseQty:1, gramsPerServing:250, protein:24, carbs:12, sugar:6, fat:34, kcal:450 },
  // 해산물
  { cat:"고기·구이", key:"오징어볶음", aliases:["오징어볶음"], unit:"count", baseQty:1, gramsPerServing:300, protein:24, carbs:24, sugar:12, fat:12, kcal:330 },
  { cat:"고기·구이", key:"주꾸미삼겹", aliases:["주꾸미삼겹","쭈삼"], unit:"count", baseQty:1, gramsPerServing:350, protein:28, carbs:20, sugar:9, fat:28, kcal:470 },
  { cat:"국·탕", key:"꽃게탕", aliases:["꽃게탕","게탕"], unit:"count", baseQty:1, gramsPerServing:500, protein:22, carbs:13, sugar:4, fat:4, kcal:176 },
  { cat:"국·탕", key:"해물탕", aliases:["해물탕"], unit:"count", baseQty:1, protein:30, carbs:15, sugar:4, fat:8, kcal:280 },
  { cat:"국·탕", key:"알탕", aliases:["알탕"], unit:"count", baseQty:1, protein:28, carbs:12, sugar:3, fat:10, kcal:270 },
  { cat:"국·탕", key:"짬뽕순두부", aliases:["짬뽕순두부"], unit:"count", baseQty:1, protein:22, carbs:20, sugar:5, fat:16, kcal:340 },
  // 인기 외식/한식
  { cat:"한식", key:"제육쌈밥", aliases:["제육쌈밥","쌈밥"], unit:"count", baseQty:1, gramsPerServing:450, protein:30, carbs:95, sugar:10, fat:24, kcal:700 },
  { cat:"한식", key:"보쌈정식", aliases:["보쌈정식"], unit:"count", baseQty:1, gramsPerServing:500, protein:38, carbs:40, sugar:6, fat:34, kcal:640 },
  { cat:"한식", key:"콩나물국밥", aliases:["콩나물국밥"], unit:"count", baseQty:1, gramsPerServing:600, protein:14, carbs:60, sugar:3, fat:8, kcal:380 },
  { cat:"한식", key:"육회비빔밥", aliases:["육회비빔밥"], unit:"count", baseQty:1, gramsPerServing:450, protein:24, carbs:88, sugar:8, fat:14, kcal:580 },
  { cat:"한식", key:"산낙지", aliases:["산낙지"], unit:"count", baseQty:1, gramsPerServing:150, protein:16, carbs:4, sugar:0, fat:1.5, kcal:90 },
  { cat:"한식", key:"골뱅이소면", aliases:["골뱅이소면"], unit:"count", baseQty:1, gramsPerServing:400, protein:22, carbs:70, sugar:14, fat:8, kcal:470 },

  // ---- 고기 부위별 (100g 생고기/구이 전 기준) ----
  // 돼지고기
  { cat:"고기·구이", key:"대패삼겹살(생고기 기준)", aliases:["대패삼겹살","대패삼겹","대패"], unit:"gram", baseQty:100, gramsPerServing:150, protein:17, carbs:0, sugar:0, fat:30, kcal:330 },
  { cat:"고기·구이", key:"가브리살(생고기 기준)", aliases:["가브리살","가브리"], unit:"gram", baseQty:100, gramsPerServing:150, protein:19, carbs:0, sugar:0, fat:20, kcal:260 },
  { cat:"고기·구이", key:"등갈비(생, 뼈 제외)", aliases:["등갈비","돼지등갈비"], unit:"gram", baseQty:100, protein:17, carbs:0, sugar:0, fat:24, kcal:290 },
  { cat:"고기·구이", key:"항정살(생고기 기준)", aliases:["항정","항정살"], unit:"gram", baseQty:100, gramsPerServing:150, protein:19, carbs:0, sugar:0, fat:25, kcal:300 },
  { cat:"고기·구이", key:"갈매기살(생고기 기준)", aliases:["갈매기"], unit:"gram", baseQty:100, protein:21, carbs:0, sugar:0, fat:14, kcal:210 },
  { cat:"고기·구이", key:"돼지앞다리살", aliases:["앞다리살","전지"], unit:"gram", baseQty:100, protein:20, carbs:0, sugar:0, fat:12, kcal:190 },
  { cat:"고기·구이", key:"돼지뒷다리살", aliases:["뒷다리살","후지"], unit:"gram", baseQty:100, protein:21, carbs:0, sugar:0, fat:7, kcal:150 },
  { cat:"고기·구이", key:"돼지등심", aliases:["돼지등심"], unit:"gram", baseQty:100, protein:22, carbs:0, sugar:0, fat:6, kcal:145 },
  { cat:"고기·구이", key:"돼지안심(부위)", aliases:["돼지안심살","돼지 안심","돼지안심"], unit:"gram", baseQty:100, protein:22, carbs:0, sugar:0, fat:4, kcal:125 },
  { cat:"고기·구이", key:"오겹살", aliases:["오겹살"], unit:"gram", baseQty:100, protein:16, carbs:0, sugar:0, fat:36, kcal:395 },
  { cat:"고기·구이", key:"돼지갈비(생)", aliases:["돼지갈비살","포크립"], unit:"gram", baseQty:100, protein:18, carbs:0, sugar:0, fat:25, kcal:300 },
  // 소고기
  { cat:"고기·구이", key:"소안심(생)", aliases:["소안심","안심"], unit:"gram", baseQty:100, protein:22, carbs:0, sugar:0, fat:10, kcal:180 },
  { cat:"고기·구이", key:"꽃등심(생)", aliases:["꽃등심","한우 꽃등심","소 꽃등심"], unit:"gram", baseQty:100, gramsPerServing:150, protein:18, carbs:0, sugar:0, fat:28, kcal:320 },
  { cat:"고기·구이", key:"채끝(생)", aliases:["채끝","채끝등심"], unit:"gram", baseQty:100, protein:21, carbs:0, sugar:0, fat:14, kcal:215 },
  { cat:"고기·구이", key:"차돌박이(생고기 기준)", aliases:["차돌","차돌박이"], unit:"gram", baseQty:100, gramsPerServing:150, protein:18, carbs:0, sugar:0, fat:30, kcal:340 },
  { cat:"고기·구이", key:"부챗살", aliases:["부챗살","부채살"], unit:"gram", baseQty:100, protein:21, carbs:0, sugar:0, fat:12, kcal:195 },
  { cat:"고기·구이", key:"살치살", aliases:["살치살"], unit:"gram", baseQty:100, protein:18, carbs:0, sugar:0, fat:28, kcal:325 },
  { cat:"고기·구이", key:"토시살", aliases:["토시살"], unit:"gram", baseQty:100, protein:20, carbs:0, sugar:0, fat:16, kcal:230 },
  { cat:"고기·구이", key:"우삼겹", aliases:["우삼겹"], unit:"gram", baseQty:100, protein:17, carbs:0, sugar:0, fat:32, kcal:355 },
  { cat:"고기·구이", key:"소갈비살(생고기 기준)", aliases:["갈비살","꽃갈비살","소갈비살","꽃갈비"], unit:"gram", baseQty:100, gramsPerServing:150, protein:19, carbs:0, sugar:0, fat:22, kcal:280 },
  { cat:"고기·구이", key:"양지(생)", aliases:["양지","양지머리"], unit:"gram", baseQty:100, protein:20, carbs:0, sugar:0, fat:15, kcal:220 },
  { cat:"고기·구이", key:"사태", aliases:["사태"], unit:"gram", baseQty:100, protein:21, carbs:0, sugar:0, fat:6, kcal:140 },
  { cat:"고기·구이", key:"우둔살", aliases:["우둔","홍두깨살","우둔살","소고기 우둔","소고기 우둔살"], unit:"gram", baseQty:100, protein:22, carbs:0, sugar:0, fat:4, kcal:125 },

  // 닭·기타
  { cat:"고기·구이", key:"닭날개", aliases:["닭날개","윙"], unit:"gram", baseQty:100, protein:20, carbs:0, sugar:0, fat:13, kcal:200 },
  { cat:"고기·구이", key:"오리고기(생)", aliases:["오리고기","오리살"], unit:"gram", baseQty:100, protein:19, carbs:0, sugar:0, fat:28, kcal:335 },
  { cat:"고기·구이", key:"양고기(생고기 기준)", aliases:["양고기살","램구이","양고기","램"], unit:"gram", baseQty:100, gramsPerServing:150, protein:20, carbs:0, sugar:0, fat:21, kcal:280 },
  { cat:"고기·구이", key:"양갈비(생)", aliases:["양갈비살","램찹","양갈비"], unit:"gram", baseQty:100, protein:18, carbs:0, sugar:0, fat:25, kcal:300 },
  // 꼬치류 (1꼬치 기준)
  { cat:"고기·구이", key:"소고기꼬치", aliases:["소고기꼬치"], unit:"count", baseQty:1, gramsPerServing:40, protein:10, carbs:2, sugar:1, fat:6, kcal:100 },
  { cat:"고기·구이", key:"떡꼬치", aliases:["떡꼬치"], unit:"count", baseQty:1, gramsPerServing:80, protein:3, carbs:35, sugar:10, fat:5, kcal:200 },
  { cat:"고기·구이", key:"소시지꼬치", aliases:["소시지꼬치","프랑크꼬치"], unit:"count", baseQty:1, gramsPerServing:80, protein:8, carbs:12, sugar:4, fat:14, kcal:210 },

  // ---- 소스·양념 (1큰술 ≈ 동전크기 15g 기준) ----
  // 기본 양념
  { cat:"소스·양념", key:"소금", aliases:["소금"], unit:"count", baseQty:1, gramsPerServing:5, protein:0, carbs:0, sugar:0, fat:0, kcal:0 },
  { cat:"소스·양념", key:"후추", aliases:["후추"], unit:"count", baseQty:1, gramsPerServing:2, protein:0, carbs:1, sugar:0, fat:0, kcal:5 },
  { cat:"소스·양념", key:"설탕", aliases:["설탕"], unit:"count", baseQty:1, gramsPerServing:12, protein:0, carbs:12, sugar:12, fat:0, kcal:48 },
  { cat:"소스·양념", key:"참기름", aliases:["참기름"], unit:"count", baseQty:1, gramsPerServing:14, protein:0, carbs:0, sugar:0, fat:14, kcal:120 },
  { cat:"소스·양념", key:"들기름", aliases:["들기름"], unit:"count", baseQty:1, gramsPerServing:14, protein:0, carbs:0, sugar:0, fat:14, kcal:120 },
  { cat:"소스·양념", key:"올리브유", aliases:["올리브유","올리브오일"], unit:"count", baseQty:1, gramsPerServing:14, protein:0, carbs:0, sugar:0, fat:14, kcal:120 },
  { cat:"소스·양념", key:"식용유", aliases:["식용유","카놀라유"], unit:"count", baseQty:1, gramsPerServing:14, protein:0, carbs:0, sugar:0, fat:14, kcal:120 },
  { cat:"소스·양념", key:"버터", aliases:["버터"], unit:"count", baseQty:1, gramsPerServing:14, protein:0.1, carbs:0, sugar:0, fat:11, kcal:100 },
  { cat:"소스·양념", key:"마요네즈", aliases:["마요네즈","마요"], unit:"count", baseQty:1, gramsPerServing:14, protein:0.2, carbs:1, sugar:1, fat:11, kcal:100 },
  // 일반 소스
  { cat:"소스·양념", key:"케찹", aliases:["케찹","케첩","토마토케찹"], unit:"count", baseQty:1, protein:0.2, carbs:5, sugar:4, fat:0, kcal:20 },
  { cat:"소스·양념", key:"머스타드", aliases:["머스타드","머스터드"], unit:"count", baseQty:1, protein:0.5, carbs:1, sugar:1, fat:0.5, kcal:12 },
  { cat:"소스·양념", key:"허니머스타드", aliases:["허니머스타드"], unit:"count", baseQty:1, protein:0.3, carbs:6, sugar:5, fat:2, kcal:45 },
  { cat:"소스·양념", key:"칠리소스", aliases:["칠리소스","스위트칠리"], unit:"count", baseQty:1, protein:0.2, carbs:8, sugar:7, fat:0, kcal:35 },
  { cat:"소스·양념", key:"굴소스", aliases:["굴소스"], unit:"count", baseQty:1, protein:1, carbs:5, sugar:3, fat:0, kcal:25 },
  { cat:"소스·양념", key:"간장", aliases:["간장"], unit:"count", baseQty:1, protein:1.3, carbs:1.5, sugar:0.5, fat:0, kcal:11 },
  { cat:"소스·양념", key:"진간장", aliases:["진간장"], unit:"count", baseQty:1, protein:1.3, carbs:2, sugar:1, fat:0, kcal:14 },
  { cat:"소스·양념", key:"된장", aliases:["된장"], unit:"count", baseQty:1, protein:2, carbs:3, sugar:1, fat:1, kcal:30 },
  { cat:"소스·양념", key:"고추장", aliases:["고추장"], unit:"count", baseQty:1, protein:1, carbs:9, sugar:5, fat:0.5, kcal:45 },
  { cat:"소스·양념", key:"쌈장", aliases:["쌈장"], unit:"count", baseQty:1, protein:1.5, carbs:5, sugar:2, fat:1, kcal:38 },
  { cat:"소스·양념", key:"초고추장", aliases:["초고추장"], unit:"count", baseQty:1, protein:0.8, carbs:10, sugar:7, fat:0.3, kcal:48 },
  { cat:"소스·양념", key:"스테이크소스", aliases:["스테이크소스","A1소스"], unit:"count", baseQty:1, protein:0.3, carbs:4, sugar:3, fat:0, kcal:18 },
  { cat:"소스·양념", key:"바베큐소스", aliases:["바베큐소스","BBQ소스"], unit:"count", baseQty:1, protein:0.2, carbs:7, sugar:6, fat:0, kcal:30 },
  { cat:"소스·양념", key:"돈까스소스", aliases:["돈까스소스","돈가스소스"], unit:"count", baseQty:1, protein:0.3, carbs:6, sugar:4, fat:0, kcal:28 },
  { cat:"소스·양념", key:"타르타르소스", aliases:["타르타르소스","타르타르"], unit:"count", baseQty:1, protein:0.3, carbs:2, sugar:1, fat:8, kcal:75 },
  { cat:"소스·양념", key:"치킨소스", aliases:["치킨소스","양념치킨소스"], unit:"count", baseQty:1, protein:0.5, carbs:9, sugar:7, fat:1, kcal:48 },
  { cat:"소스·양념", key:"칠리마요", aliases:["칠리마요"], unit:"count", baseQty:1, protein:0.3, carbs:4, sugar:3, fat:9, kcal:95 },
  { cat:"소스·양념", key:"스리라차", aliases:["스리라차","시라차"], unit:"count", baseQty:1, protein:0.2, carbs:2, sugar:2, fat:0, kcal:10 },
  { cat:"소스·양념", key:"핫소스", aliases:["핫소스","타바스코"], unit:"count", baseQty:1, protein:0.1, carbs:0.5, sugar:0, fat:0, kcal:3 },
  { cat:"소스·양념", key:"파스타소스", aliases:["파스타소스","토마토소스"], unit:"count", baseQty:1, protein:0.5, carbs:4, sugar:3, fat:1, kcal:25 },
  { cat:"소스·양념", key:"발사믹", aliases:["발사믹","발사믹식초"], unit:"count", baseQty:1, protein:0.1, carbs:3, sugar:2, fat:0, kcal:14 },
  { cat:"소스·양념", key:"오리엔탈드레싱", aliases:["오리엔탈드레싱"], unit:"count", baseQty:1, protein:0.2, carbs:3, sugar:2, fat:4, kcal:50 },
  { cat:"소스·양념", key:"시저드레싱", aliases:["시저드레싱"], unit:"count", baseQty:1, protein:0.5, carbs:1, sugar:1, fat:8, kcal:75 },
  { cat:"소스·양념", key:"랜치드레싱", aliases:["랜치드레싱","랜치소스"], unit:"count", baseQty:1, protein:0.3, carbs:1, sugar:1, fat:9, kcal:80 },
  // 저칼로리 (비비드 등 제로/라이트 계열)
  { cat:"소스·양념", key:"저칼로리 케찹", aliases:["저칼로리 케찹","제로케찹","비비드케찹"], unit:"count", baseQty:1, protein:0.1, carbs:1, sugar:0, fat:0, kcal:5 },
  { cat:"소스·양념", key:"저칼로리 머스타드", aliases:["저칼로리 머스타드","제로머스타드"], unit:"count", baseQty:1, protein:0.3, carbs:0.5, sugar:0, fat:0, kcal:5 },
  { cat:"소스·양념", key:"저칼로리 칠리소스", aliases:["저칼로리 칠리소스","제로칠리소스"], unit:"count", baseQty:1, protein:0.1, carbs:1.5, sugar:0, fat:0, kcal:7 },
  { cat:"소스·양념", key:"저칼로리 굴소스", aliases:["저칼로리 굴소스","제로굴소스"], unit:"count", baseQty:1, protein:0.8, carbs:2, sugar:0, fat:0, kcal:10 },
  { cat:"소스·양념", key:"저칼로리 마요", aliases:["저칼로리 마요","제로마요","라이트마요"], unit:"count", baseQty:1, protein:0.2, carbs:1, sugar:0.5, fat:3, kcal:30 },
  { cat:"소스·양념", key:"저칼로리 바베큐", aliases:["저칼로리 바베큐","제로바베큐"], unit:"count", baseQty:1, protein:0.2, carbs:2, sugar:0, fat:0, kcal:10 },
  { cat:"소스·양념", key:"저칼로리 스테이크소스", aliases:["저칼로리 스테이크소스"], unit:"count", baseQty:1, protein:0.3, carbs:1.5, sugar:0, fat:0, kcal:8 },
  { cat:"소스·양념", key:"저칼로리 돈까스소스", aliases:["저칼로리 돈까스소스"], unit:"count", baseQty:1, protein:0.3, carbs:2, sugar:0, fat:0, kcal:10 },
  { cat:"소스·양념", key:"저칼로리 데리야끼", aliases:["저칼로리 데리야끼","제로데리야끼"], unit:"count", baseQty:1, protein:0.5, carbs:2, sugar:0, fat:0, kcal:10 },
  { cat:"소스·양념", key:"제로 스위트칠리", aliases:["제로 스위트칠리","저칼로리 스위트칠리"], unit:"count", baseQty:1, protein:0.1, carbs:2, sugar:0, fat:0, kcal:8 },
  // 소스 추가분 (1큰술 15g). 탕수육 소스는 시판·식약처 자료 100g 130~175kcal의 중간
  { cat:"소스·양념", key:"탕수육 소스", aliases:["탕수육 소스","탕수육소스","탕수소스","꿔바로우 소스"], not:/소스(?:적게|조금|없이|빼|안|듬뿍|많이|보통|x)/i, unit:"count", baseQty:1, gramsPerServing:15, protein:0.1, carbs:5.9, sugar:5, fat:0, kcal:24 },
  { cat:"소스·양념", key:"저당 탕수육 소스", aliases:["저당 탕수육 소스","제로 탕수육 소스","저칼로리 탕수육 소스"], unit:"count", baseQty:1, gramsPerServing:15, protein:0.1, carbs:3.5, sugar:1, fat:0, kcal:15 },
  { cat:"소스·양념", key:"간장치킨소스", aliases:["간장치킨소스","간장치킨 소스","간장마늘소스","간장마늘 소스"], unit:"count", baseQty:1, gramsPerServing:15, protein:0.5, carbs:8, sugar:6.5, fat:0, kcal:34 },
  { cat:"소스·양념", key:"깐풍소스", aliases:["깐풍소스","깐풍기 소스"], unit:"count", baseQty:1, gramsPerServing:15, protein:0.3, carbs:5, sugar:4, fat:0.8, kcal:28 },
  { cat:"소스·양념", key:"유린기 소스", aliases:["유린기 소스","유린기소스"], unit:"count", baseQty:1, gramsPerServing:15, protein:0.4, carbs:4, sugar:3.5, fat:0.3, kcal:20 },
  { cat:"소스·양념", key:"떡볶이소스", aliases:["떡볶이소스","떡볶이 소스","떡볶이양념"], unit:"count", baseQty:1, gramsPerServing:15, protein:0.5, carbs:7, sugar:5, fat:0.2, kcal:32 },
  { cat:"소스·양념", key:"불닭소스", aliases:["불닭소스","불닭 소스","까르보불닭소스"], unit:"count", baseQty:1, gramsPerServing:15, protein:0.4, carbs:3.8, sugar:2, fat:0.6, kcal:22 },
  { cat:"소스·양념", key:"마라소스", aliases:["마라소스","마라 소스","훠궈소스"], unit:"count", baseQty:1, gramsPerServing:15, protein:0.6, carbs:2, sugar:0.5, fat:4, kcal:46 },
  { cat:"소스·양념", key:"스리라차마요", aliases:["스리라차마요","스리라차 마요","불닭마요"], unit:"count", baseQty:1, gramsPerServing:15, protein:0.3, carbs:3, sugar:2, fat:4.5, kcal:55 },
  { cat:"소스·양념", key:"갈릭디핑소스", aliases:["갈릭디핑소스","갈릭디핑","갈릭소스","갈릭마요","마늘소스","마늘마요"], unit:"count", baseQty:1, gramsPerServing:15, protein:0.2, carbs:2, sugar:1.5, fat:7, kcal:72 },
  { cat:"소스·양념", key:"치즈소스", aliases:["치즈소스","치즈디핑소스","나초치즈소스","치즈딥"], unit:"count", baseQty:1, gramsPerServing:15, protein:0.5, carbs:1.5, sugar:0.7, fat:2.4, kcal:30 },
  { cat:"소스·양념", key:"사우전아일랜드드레싱", aliases:["사우전아일랜드드레싱","사우전아일랜드","싸우전아일랜드"], unit:"count", baseQty:1, gramsPerServing:15, protein:0.2, carbs:2.5, sugar:2.3, fat:5.8, kcal:63 },
  { cat:"소스·양념", key:"참깨드레싱", aliases:["참깨드레싱","참깨소스","흑임자드레싱","흑임자소스"], unit:"count", baseQty:1, gramsPerServing:15, protein:0.5, carbs:3.2, sugar:2.5, fat:5, kcal:60 },
  { cat:"소스·양념", key:"발사믹글레이즈", aliases:["발사믹글레이즈","발사믹 글레이즈","발사믹소스"], unit:"count", baseQty:1, gramsPerServing:15, protein:0.1, carbs:7.5, sugar:6, fat:0, kcal:31 },
  { cat:"소스·양념", key:"땅콩소스", aliases:["땅콩소스","월남쌈소스","월남쌈 땅콩소스"], unit:"count", baseQty:1, gramsPerServing:15, protein:1, carbs:4.5, sugar:3.5, fat:2.7, kcal:46 },
  { cat:"소스·양념", key:"피쉬소스", aliases:["피쉬소스","느억맘","느억맘소스"], unit:"count", baseQty:1, gramsPerServing:15, protein:0.3, carbs:2.5, sugar:2.3, fat:0, kcal:11 },
  { cat:"소스·양념", key:"쯔유", aliases:["쯔유","메밀소스","우동간장"], unit:"count", baseQty:1, gramsPerServing:15, protein:0.4, carbs:2.2, sugar:1.8, fat:0, kcal:10 },
  { cat:"소스·양념", key:"폰즈소스", aliases:["폰즈소스","폰즈","유자폰즈"], unit:"count", baseQty:1, gramsPerServing:15, protein:0.4, carbs:1.8, sugar:1.3, fat:0, kcal:9 },
  { cat:"소스·양념", key:"양념간장", aliases:["양념간장","양념장","만두간장","초간장"], unit:"count", baseQty:1, gramsPerServing:15, protein:0.8, carbs:2, sugar:1, fat:0.4, kcal:15 },
  { cat:"소스·양념", key:"크림파스타소스", aliases:["크림파스타소스","크림소스","로제소스","알프레도소스"], unit:"count", baseQty:1, gramsPerServing:15, protein:0.4, carbs:1.2, sugar:0.6, fat:2.2, kcal:26 },
  { cat:"소스·양념", key:"올리고당", aliases:["올리고당","물엿","요리당"], unit:"count", baseQty:1, gramsPerServing:15, protein:0, carbs:11.5, sugar:6.5, fat:0, kcal:45 },
  { cat:"소스·양념", key:"알룰로스", aliases:["알룰로스","알룰로오스"], unit:"count", baseQty:1, gramsPerServing:15, protein:0, carbs:0, sugar:0, fat:0, kcal:1 },
  { cat:"소스·양념", key:"메이플시럽", aliases:["메이플시럽","핫케이크시럽","핫케익시럽","시럽"], not:/시럽(?:추가|빼|없이|x)|(?:바닐라|헤이즐넛|카라멜)시럽/i, unit:"count", baseQty:1, gramsPerServing:15, protein:0, carbs:10.5, sugar:9.5, fat:0, kcal:42 },
  { cat:"소스·양념", key:"딸기잼", aliases:["딸기잼","포도잼","블루베리잼","사과잼"], unit:"count", baseQty:1, gramsPerServing:15, protein:0, carbs:9.5, sugar:8, fat:0, kcal:39 },
  { cat:"소스·양념", key:"데리야끼소스", aliases:["데리야끼소스","데리야끼"], unit:"count", baseQty:1, protein:0.6, carbs:6, sugar:5, fat:0, kcal:28 },

  // ===== 2026-12 추가 (자주 먹는데 없던 음식 113종) =====
  // 라면·음료·과자·보충제 등 브랜드 제품은 포장 표기값(용량·열량·탄단지·당류), 일반 음식은 식품성분표 대표값 기준 1인분.
  // 음료는 마신 양이 물 섭취에 잡히도록 liquidMl = 1회 용량(ml). 술은 물 섭취로 치지 않아 liquidMl을 두지 않는다.
  { cat:"한식", key:"청국장", aliases:["청국장","청국장찌개"], unit:"count", baseQty:1, gramsPerServing:400, protein:17, carbs:15, sugar:4, fat:10, kcal:220 },
  { cat:"한식", key:"고추장찌개", aliases:["고추장찌개"], unit:"count", baseQty:1, gramsPerServing:400, protein:16, carbs:18, sugar:6, fat:13, kcal:260 },
  { cat:"한식", key:"참치김치찌개", aliases:["참치김치찌개","참치찌개"], unit:"count", baseQty:1, gramsPerServing:400, protein:20, carbs:12, sugar:5, fat:16, kcal:280 },
  { cat:"한식", key:"돌솥비빔밥", aliases:["돌솥비빔밥"], unit:"count", baseQty:1, gramsPerServing:500, protein:18, carbs:100, sugar:8, fat:18, kcal:650 },
  { cat:"한식", key:"갈비찜", aliases:["갈비찜","소갈비찜"], unit:"count", baseQty:1, gramsPerServing:300, protein:35, carbs:25, sugar:18, fat:34, kcal:560 },
  { cat:"한식", key:"아귀찜", aliases:["아귀찜"], unit:"count", baseQty:1, gramsPerServing:400, protein:35, carbs:35, sugar:10, fat:10, kcal:380 },
  { cat:"한식", key:"해물찜", aliases:["해물찜"], unit:"count", baseQty:1, gramsPerServing:400, protein:40, carbs:38, sugar:10, fat:11, kcal:420 },
  { cat:"한식", key:"돼지국밥", aliases:["돼지국밥"], unit:"count", baseQty:1, gramsPerServing:700, protein:32, carbs:75, sugar:2, fat:24, kcal:650 },
  { cat:"한식", key:"오징어덮밥", aliases:["오징어덮밥"], unit:"count", baseQty:1, gramsPerServing:450, protein:26, carbs:100, sugar:14, fat:15, kcal:650 },
  { cat:"한식", key:"충무김밥", aliases:["충무김밥"], unit:"count", baseQty:1, gramsPerServing:300, protein:14, carbs:80, sugar:10, fat:8, kcal:450 },
  { cat:"고기·구이", key:"편육", aliases:["편육","돼지편육","머리고기"], unit:"gram", baseQty:100, protein:20, carbs:0, sugar:0, fat:18, kcal:240 },
  { cat:"반찬·야채", key:"고등어조림", aliases:["고등어조림"], unit:"count", baseQty:1, gramsPerServing:200, protein:28, carbs:12, sugar:6, fat:19, kcal:330 },
  { cat:"반찬·야채", key:"갈치조림", aliases:["갈치조림"], unit:"count", baseQty:1, gramsPerServing:200, protein:26, carbs:12, sugar:6, fat:12, kcal:260 },
  { cat:"반찬·야채", key:"생선구이", aliases:["생선구이"], unit:"count", baseQty:1, gramsPerServing:120, protein:24, carbs:0, sugar:0, fat:15, kcal:230 },
  { cat:"고기·구이", key:"떡갈비", aliases:["떡갈비"], unit:"count", baseQty:1, gramsPerServing:100, servingName:"1개", protein:15, carbs:12, sugar:7, fat:16, kcal:250 },
  // 구워서 뼈 뺀 살 기준 추정 (LA갈비 구이·양념소갈비살 100g 200~340kcal 사이)
  { cat:"고기·구이", key:"양념소갈비", aliases:["양념소갈비","소양념갈비","소갈비양념","양념소갈비구이","양념소갈비살","소왕갈비"], unit:"count", baseQty:1, gramsPerServing:200, servingName:"1인분 살", protein:32, carbs:16, sugar:12, fat:34, kcal:500 },
  { cat:"고기·구이", key:"간장마늘소갈비", aliases:["간장마늘소갈비","마늘간장소갈비","간장소갈비","마늘소갈비","간장마늘갈비","마늘간장갈비","간장마늘소갈비구이","간장마늘소갈비살"], unit:"count", baseQty:1, gramsPerServing:200, servingName:"1인분 살", protein:33, carbs:12, sugar:7, fat:34, kcal:490 },
  { cat:"고기·구이", key:"LA갈비(양념)", aliases:["LA갈비","la갈비","엘에이갈비"], unit:"count", baseQty:1, gramsPerServing:200, protein:30, carbs:20, sugar:16, fat:36, kcal:520 },
  { cat:"한식", key:"소불고기", aliases:["소불고기","소고기불고기"], unit:"count", baseQty:1, gramsPerServing:250, protein:35, carbs:20, sugar:15, fat:25, kcal:450 },
  { cat:"한식", key:"돼지불고기", aliases:["돼지불고기"], unit:"count", baseQty:1, gramsPerServing:250, protein:30, carbs:22, sugar:16, fat:30, kcal:480 },
  { cat:"한식", key:"오삼불고기", aliases:["오삼불고기"], unit:"count", baseQty:1, gramsPerServing:300, protein:32, carbs:28, sugar:14, fat:30, kcal:520 },
  { cat:"고기·구이", key:"돼지주물럭", aliases:["주물럭","돼지주물럭"], unit:"count", baseQty:1, gramsPerServing:200, protein:30, carbs:6, sugar:3, fat:42, kcal:520 },
  { cat:"한식", key:"녹두전", aliases:["녹두전","빈대떡"], unit:"count", baseQty:1, gramsPerServing:150, servingName:"1장", protein:12, carbs:30, sugar:2, fat:17, kcal:320 },
  { cat:"면류", key:"밀면", aliases:["밀면","물밀면","비빔밀면"], unit:"count", baseQty:1, gramsPerServing:650, protein:18, carbs:100, sugar:10, fat:5, kcal:520 },
  { cat:"한식", key:"누룽지(끓인)", aliases:["누룽지","숭늉"], unit:"count", baseQty:1, gramsPerServing:300, protein:4, carbs:40, sugar:0, fat:0.5, kcal:180 },
  { cat:"한식", key:"전복죽", aliases:["전복죽"], unit:"count", baseQty:1, gramsPerServing:400, protein:12, carbs:55, sugar:1, fat:6, kcal:320 },
  { cat:"한식", key:"팥죽", aliases:["팥죽"], unit:"count", baseQty:1, gramsPerServing:400, protein:10, carbs:78, sugar:15, fat:2, kcal:380 },
  { cat:"한식", key:"닭죽", aliases:["닭죽"], unit:"count", baseQty:1, gramsPerServing:400, protein:18, carbs:50, sugar:1, fat:6, kcal:330 },
  { cat:"한식", key:"야채죽", aliases:["야채죽"], unit:"count", baseQty:1, gramsPerServing:400, protein:6, carbs:52, sugar:2, fat:3, kcal:260 },
  { cat:"한식", key:"호박죽", aliases:["호박죽"], unit:"count", baseQty:1, gramsPerServing:300, protein:5, carbs:55, sugar:22, fat:1, kcal:250 },
  { cat:"분식", key:"짜장떡볶이", aliases:["짜장떡볶이"], unit:"count", baseQty:1, gramsPerServing:350, protein:12, carbs:110, sugar:18, fat:10, kcal:580 },
  { cat:"분식", key:"치즈핫도그", aliases:["치즈핫도그","명랑핫도그"], unit:"count", baseQty:1, gramsPerServing:150, servingName:"1개", protein:12, carbs:42, sugar:8, fat:20, kcal:400 },
  { cat:"분식", key:"주먹밥", aliases:["주먹밥"], unit:"count", baseQty:1, gramsPerServing:120, servingName:"1개", protein:5, carbs:45, sugar:2, fat:3, kcal:230 },
  { cat:"분식", key:"유부초밥", aliases:["유부초밥"], unit:"count", baseQty:1, gramsPerServing:200, servingName:"6개", protein:8, carbs:70, sugar:14, fat:7, kcal:380 },
  { cat:"분식", key:"김치만두", aliases:["김치만두"], unit:"count", baseQty:1, gramsPerServing:40, servingName:"1개", protein:3, carbs:10, sugar:1, fat:2.5, kcal:75 },
  { cat:"분식", key:"고기만두", aliases:["고기만두"], unit:"count", baseQty:1, gramsPerServing:40, servingName:"1개", protein:4, carbs:10, sugar:1, fat:3.8, kcal:90 },
  { cat:"중식", key:"간짜장", aliases:["간짜장"], unit:"count", baseQty:1, gramsPerServing:700, protein:22, carbs:120, sugar:12, fat:25, kcal:800 },
  { cat:"중식", key:"팔보채", aliases:["팔보채"], unit:"count", baseQty:1, gramsPerServing:350, protein:35, carbs:25, sugar:8, fat:20, kcal:420 },
  { cat:"중식", key:"딤섬(하가우)", aliases:["딤섬","하가우"], unit:"count", baseQty:1, gramsPerServing:30, servingName:"1개", protein:2.5, carbs:7, sugar:0.5, fat:2, kcal:55 },
  { cat:"중식", key:"샤오롱바오", aliases:["샤오롱바오","소룡포"], unit:"count", baseQty:1, gramsPerServing:30, servingName:"1개", protein:3, carbs:6, sugar:0.5, fat:2.8, kcal:60 },
  { cat:"중식", key:"유산슬", aliases:["유산슬"], unit:"count", baseQty:1, gramsPerServing:350, protein:30, carbs:22, sugar:4, fat:19, kcal:380 },
  { cat:"일식", key:"치즈돈까스", aliases:["치즈돈까스","치즈돈가스"], unit:"count", baseQty:1, gramsPerServing:300, protein:36, carbs:55, sugar:5, fat:46, kcal:780 },
  { cat:"일식", key:"오코노미야키", aliases:["오코노미야키","오코노미야끼"], unit:"count", baseQty:1, gramsPerServing:300, servingName:"1장", protein:20, carbs:55, sugar:10, fat:28, kcal:550 },
  { cat:"일식", key:"연어덮밥", aliases:["연어덮밥","사케동"], unit:"count", baseQty:1, gramsPerServing:400, protein:28, carbs:90, sugar:8, fat:20, kcal:650 },
  { cat:"아시안", key:"리조또", aliases:["리조또","리소토"], unit:"count", baseQty:1, gramsPerServing:350, protein:16, carbs:65, sugar:4, fat:28, kcal:580 },
  { cat:"아시안", key:"함박스테이크", aliases:["함박스테이크","함바그"], unit:"count", baseQty:1, gramsPerServing:300, protein:28, carbs:25, sugar:10, fat:34, kcal:520 },
  { cat:"아시안", key:"부리또", aliases:["부리또","부리토"], unit:"count", baseQty:1, gramsPerServing:300, servingName:"1개", protein:26, carbs:75, sugar:4, fat:23, kcal:620 },
  { cat:"아시안", key:"케밥", aliases:["케밥"], unit:"count", baseQty:1, gramsPerServing:300, servingName:"1개", protein:30, carbs:55, sugar:5, fat:28, kcal:600 },
  { cat:"버거", key:"맥도날드 치즈버거", aliases:["치즈버거"], unit:"count", baseQty:1, gramsPerServing:115, protein:15, carbs:32, sugar:7, fat:13, kcal:300 },
  { cat:"버거", key:"맥도날드 에그 맥머핀", aliases:["에그맥머핀","에그 맥머핀","맥모닝","맥머핀"], unit:"count", baseQty:1, gramsPerServing:135, protein:17, carbs:30, sugar:3, fat:13, kcal:300 },
  { cat:"버거", key:"어니언링", aliases:["어니언링"], unit:"count", baseQty:1, gramsPerServing:100, servingName:"1개(M)", protein:4, carbs:35, sugar:4, fat:18, kcal:320 },
  { cat:"버거", key:"KFC 핫윙", aliases:["핫윙"], unit:"count", baseQty:1, gramsPerServing:35, servingName:"1조각", protein:8, carbs:3, sugar:0, fat:7, kcal:105 },
  { cat:"치킨", key:"파닭", aliases:["파닭","파닭치킨"], unit:"count", baseQty:1, gramsPerServing:800, protein:125, carbs:75, sugar:10, fat:105, kcal:1800 },
  { cat:"기본재료", key:"훈제닭가슴살", aliases:["훈제닭가슴살","훈제 닭가슴살"], unit:"gram", baseQty:100, protein:23, carbs:2, sugar:1, fat:2, kcal:120 },
  { cat:"기본재료", key:"닭가슴살 스테이크", aliases:["닭가슴살 스테이크","닭가슴살스테이크"], unit:"count", baseQty:1, gramsPerServing:100, servingName:"1개", protein:20, carbs:5, sugar:2, fat:4.5, kcal:140 },
  { cat:"면류", key:"신라면", aliases:["신라면"], unit:"count", baseQty:1, gramsPerServing:120, servingName:"1봉", protein:10, carbs:79, sugar:4, fat:16, kcal:500 },
  { cat:"면류", key:"진라면 매운맛", aliases:["진라면","진라면 매운맛"], unit:"count", baseQty:1, gramsPerServing:120, servingName:"1봉", protein:11, carbs:80, sugar:4.6, fat:15, kcal:500 },
  { cat:"면류", key:"너구리", aliases:["너구리"], unit:"count", baseQty:1, gramsPerServing:120, servingName:"1봉", protein:8, carbs:83, sugar:5, fat:14, kcal:495 },
  { cat:"기본재료", key:"햇반", aliases:["햇반","즉석밥"], unit:"count", baseQty:1, gramsPerServing:210, servingName:"1개", protein:5, carbs:69, sugar:0, fat:1, kcal:315 },
  { cat:"편의점", key:"맛밤", aliases:["맛밤"], unit:"count", baseQty:1, gramsPerServing:80, servingName:"1봉", protein:2.5, carbs:31, sugar:11, fat:0.8, kcal:140 },
  { cat:"편의점", key:"구운계란", aliases:["구운계란","맥반석계란"], unit:"count", baseQty:1, gramsPerServing:50, servingName:"1개", protein:6.5, carbs:0.5, sugar:0.3, fat:5, kcal:75 },
  { cat:"유제품·보충제", key:"딸기우유", aliases:["딸기우유"], unit:"count", baseQty:1, gramsPerServing:200, protein:5.5, carbs:19, sugar:18, fat:3, kcal:125, liquidMl:200 },
  { cat:"유제품·보충제", key:"요플레 오리지널", aliases:["요플레"], unit:"count", baseQty:1, gramsPerServing:85, servingName:"1개", protein:3, carbs:14, sugar:12, fat:2.5, kcal:90 },
  { cat:"음료", key:"아몬드브리즈 오리지널", aliases:["아몬드브리즈","아몬드 브리즈"], unit:"count", baseQty:1, gramsPerServing:190, protein:1.2, carbs:5.4, sugar:5.1, fat:2.3, kcal:45, liquidMl:190 },
  { cat:"유제품·보충제", key:"하이뮨 프로틴 밸런스 액티브", aliases:["하이뮨"], unit:"count", baseQty:1, gramsPerServing:250, protein:20, carbs:8, sugar:0, fat:0.8, kcal:110, liquidMl:250 },
  { cat:"유제품·보충제", key:"테이크핏 맥스", aliases:["테이크핏","테이크핏 맥스"], unit:"count", baseQty:1, gramsPerServing:250, protein:24, carbs:2, sugar:1, fat:0.5, kcal:105, liquidMl:250 },
  { cat:"간식", key:"닥터유 에너지바 저당", aliases:["닥터유","닥터유 에너지바"], unit:"count", baseQty:1, gramsPerServing:50, servingName:"1개", protein:8, carbs:23, sugar:2.4, fat:16, kcal:263 },
  { cat:"음료", key:"포카리스웨트", aliases:["포카리스웨트","포카리"], unit:"count", baseQty:1, gramsPerServing:500, servingName:"1병", protein:0, carbs:30, sugar:29, fat:0, kcal:120, liquidMl:500 },
  { cat:"음료", key:"레드불", aliases:["레드불"], unit:"count", baseQty:1, gramsPerServing:250, servingName:"1캔", protein:0, carbs:28, sugar:27, fat:0, kcal:113, liquidMl:250 },
  { cat:"음료", key:"밀키스", aliases:["밀키스"], unit:"count", baseQty:1, gramsPerServing:250, servingName:"1캔", protein:0.5, carbs:31, sugar:31, fat:0, kcal:130, liquidMl:250 },
  { cat:"빵류", key:"머핀", aliases:["머핀"], unit:"count", baseQty:1, gramsPerServing:110, protein:6, carbs:52, sugar:28, fat:20, kcal:420 },
  { cat:"디저트", key:"호떡", aliases:["호떡"], unit:"count", baseQty:1, gramsPerServing:100, protein:4, carbs:48, sugar:18, fat:9, kcal:290 },
  { cat:"카페", key:"딸기라떼", aliases:["딸기라떼","딸기 라떼","생딸기라떼","스트로베리라떼"], unit:"count", baseQty:1, gramsPerServing:355, protein:6, carbs:38, sugar:35, fat:6, kcal:230, liquidMl:355 },
  { cat:"카페", key:"스타벅스 딸기라떼(그란데)", aliases:["스타벅스 딸기라떼","스타벅스 딸기 라떼","스벅 딸기라떼"], brand:"스타벅스", unit:"count", baseQty:1, gramsPerServing:473, protein:5, carbs:39, sugar:37, fat:5, kcal:225, liquidMl:473 },
  { cat:"카페", key:"컴포즈 딸기라떼", aliases:["컴포즈 딸기라떼","컴포즈커피 딸기라떼"], brand:"컴포즈", unit:"count", baseQty:1, gramsPerServing:300, protein:5, carbs:30, sugar:28, fat:6, kcal:194, liquidMl:300 },
  { cat:"카페", key:"빽다방 딸기라떼", aliases:["빽다방 딸기라떼","빽다방 딸기 라떼"], brand:"빽다방", unit:"count", baseQty:1, gramsPerServing:590, protein:8, carbs:54, sugar:50, fat:5, kcal:331, liquidMl:590 },
  { cat:"카페", key:"초코라떼", aliases:["초코라떼","초콜릿라떼"], unit:"count", baseQty:1, gramsPerServing:355, protein:10, carbs:42, sugar:36, fat:11, kcal:310, liquidMl:355 },
  { cat:"카페", key:"흑당버블티", aliases:["흑당버블티","흑당밀크티"], unit:"count", baseQty:1, gramsPerServing:500, protein:6, carbs:80, sugar:50, fat:11, kcal:450, liquidMl:500 },
  { cat:"카페", key:"레몬에이드", aliases:["레몬에이드"], unit:"count", baseQty:1, gramsPerServing:400, protein:0, carbs:45, sugar:43, fat:0, kcal:180, liquidMl:400 },
  { cat:"카페", key:"요거트스무디", aliases:["요거트스무디","요거트 스무디"], unit:"count", baseQty:1, gramsPerServing:400, protein:7, carbs:68, sugar:58, fat:3.5, kcal:330, liquidMl:400 },
  { cat:"간식", key:"꼬깔콘 고소한맛", aliases:["꼬깔콘"], unit:"count", baseQty:1, gramsPerServing:67, servingName:"1봉", protein:3.4, carbs:39, sugar:3.4, fat:24, kcal:385 },
  { cat:"간식", key:"오징어땅콩", aliases:["오징어땅콩"], unit:"count", baseQty:1, gramsPerServing:98, servingName:"1봉", protein:11, carbs:57, sugar:14, fat:24, kcal:492 },
  { cat:"간식", key:"프링글스 오리지널", aliases:["프링글스"], unit:"count", baseQty:1, gramsPerServing:110, servingName:"1통", protein:5, carbs:55, sugar:1.5, fat:37, kcal:580 },
  { cat:"간식", key:"몽쉘", aliases:["몽쉘"], unit:"count", baseQty:1, gramsPerServing:34, servingName:"1개", protein:1.5, carbs:22, sugar:14, fat:8.5, kcal:170 },
  // ---- 소포장 과자·간식 (1봉/1개 기준, 제품 표시값·FatSecret 등록값. 당류 일부는 표시값이 없어 추정) ----
  { cat:"간식", key:"마가렛트", aliases:["마가렛트","롯데 마가렛트","마가렛"], unit:"count", baseQty:1, gramsPerServing:22, servingName:"1봉", protein:1.5, carbs:13, sugar:7, fat:6, kcal:112 },
  { cat:"간식", key:"카스타드", aliases:["카스타드","롯데 카스타드","오리온 카스타드","커스타드","커스터드","카스터드","커스더드","카스더드"], not:/[카커]스[타터더]드\s*(?:크림|푸딩|소스)/, unit:"count", baseQty:1, gramsPerServing:23, servingName:"1봉", protein:1, carbs:12, sugar:8, fat:6, kcal:105 },
  { cat:"간식", key:"화이트하임", aliases:["화이트하임","화이트하인","크라운 화이트하임"], brand:"크라운", unit:"count", baseQty:1, gramsPerServing:16, servingName:"1봉", protein:1.1, carbs:9.1, sugar:6.7, fat:5.3, kcal:88 },
  { cat:"간식", key:"초코하임", aliases:["초코하임","쵸코하임","초코하인","크라운 초코하임"], brand:"크라운", unit:"count", baseQty:1, gramsPerServing:16, servingName:"1봉", protein:1.4, carbs:9.3, sugar:6.1, fat:4.8, kcal:86 },
  { cat:"간식", key:"오예스", aliases:["오예스","해태 오예스"], unit:"count", baseQty:1, gramsPerServing:30, servingName:"1개", protein:2, carbs:16, sugar:10, fat:8.5, kcal:150 },
  { cat:"간식", key:"빅파이", aliases:["빅파이","크라운 빅파이"], unit:"count", baseQty:1, gramsPerServing:40, servingName:"1개", protein:2, carbs:24, sugar:12, fat:7, kcal:166 },
  { cat:"간식", key:"후레쉬베리", aliases:["후레쉬베리","오리온 후레쉬베리"], unit:"count", baseQty:1, gramsPerServing:28, servingName:"1봉", protein:1.5, carbs:17, sugar:9, fat:5.5, kcal:122 },
  { cat:"간식", key:"참붕어빵", aliases:["참붕어빵","오리온 참붕어빵","쫀득쫀득 참붕어빵"], unit:"count", baseQty:1, gramsPerServing:29, servingName:"1봉", protein:2, carbs:17, sugar:9, fat:5, kcal:121 },
  { cat:"간식", key:"쿠크다스", aliases:["쿠크다스","쿠쿠다스","쿠크다스 화이트토르테"], unit:"count", baseQty:1, gramsPerServing:18, servingName:"1봉", protein:1, carbs:11, sugar:6, fat:5.8, kcal:99 },
  { cat:"간식", key:"후렌치파이", aliases:["후렌치파이","해태 후렌치파이"], unit:"count", baseQty:1, gramsPerServing:13, servingName:"1봉", protein:1, carbs:9, sugar:4, fat:2.3, kcal:60 },
  { cat:"간식", key:"엄마손파이", aliases:["엄마손파이","롯데 엄마손파이"], unit:"count", baseQty:1, gramsPerServing:13, servingName:"1봉", protein:1, carbs:8, sugar:3, fat:3.5, kcal:67 },
  { cat:"간식", key:"촉촉한초코칩", aliases:["촉촉한초코칩","촉촉한 초코칩"], unit:"count", baseQty:1, gramsPerServing:20, servingName:"1봉", protein:1, carbs:12, sugar:7, fat:5.5, kcal:102 },
  { cat:"간식", key:"버터와플", aliases:["버터와플","크라운 버터와플"], unit:"count", baseQty:1, gramsPerServing:26, servingName:"1봉", protein:2, carbs:19, sugar:9, fat:4, kcal:122 },
  { cat:"간식", key:"예감", aliases:["예감","오리온 예감"], unit:"count", baseQty:1, gramsPerServing:16, servingName:"1봉", protein:1, carbs:10, sugar:2, fat:4, kcal:76 },
  { cat:"간식", key:"롯데샌드", aliases:["롯데샌드","롯데 샌드"], unit:"count", baseQty:1, gramsPerServing:53, servingName:"1봉", protein:2.2, carbs:36, sugar:15, fat:13, kcal:270 },
  { cat:"간식", key:"뽀또", aliases:["뽀또","크라운 뽀또"], unit:"count", baseQty:1, gramsPerServing:23, servingName:"1봉", protein:1, carbs:15, sugar:7, fat:6, kcal:120 },
  { cat:"간식", key:"크림블", aliases:["크림블","크라운 크림블"], unit:"count", baseQty:1, gramsPerServing:32, servingName:"1봉", protein:2, carbs:18, sugar:10, fat:9, kcal:161 },
  { cat:"간식", key:"찰떡파이", aliases:["찰떡파이","롯데 찰떡파이"], unit:"count", baseQty:1, gramsPerServing:30, servingName:"1봉", protein:1, carbs:21, sugar:10, fat:3.2, kcal:115 },
  { cat:"간식", key:"오뜨 쇼콜라", aliases:["오뜨","오뜨 쇼콜라"], unit:"count", baseQty:1, gramsPerServing:25, servingName:"1봉", protein:1.5, carbs:14, sugar:9, fat:6, kcal:114 },
  { cat:"간식", key:"비쵸비", aliases:["비쵸비"], unit:"count", baseQty:1, gramsPerServing:25, servingName:"1개", protein:1.5, carbs:14, sugar:8, fat:7, kcal:126 },
  { cat:"간식", key:"초코송이", aliases:["초코송이"], unit:"count", baseQty:1, gramsPerServing:36, servingName:"1봉", protein:2, carbs:21, sugar:14, fat:10, kcal:195 },
  { cat:"간식", key:"연양갱", aliases:["연양갱","양갱"], unit:"count", baseQty:1, gramsPerServing:55, servingName:"1개", protein:2, carbs:37, sugar:25, fat:0, kcal:155 },
  { cat:"간식", key:"자유시간", aliases:["자유시간","해태 자유시간"], unit:"count", baseQty:1, gramsPerServing:36, servingName:"1개", protein:3, carbs:22, sugar:15, fat:8, kcal:172 },
  { cat:"간식", key:"스니커즈", aliases:["스니커즈","스니커즈 땅콩"], unit:"count", baseQty:1, gramsPerServing:51, servingName:"1개", protein:4, carbs:32, sugar:27, fat:12, kcal:250 },
  { cat:"간식", key:"칸쵸", aliases:["칸쵸"], unit:"count", baseQty:1, gramsPerServing:49, servingName:"1봉", protein:3, carbs:34, sugar:16, fat:9.5, kcal:234 },
  { cat:"간식", key:"크래커", aliases:["크래커","크레커","비스킷","비스켓"], unit:"count", baseQty:1, gramsPerServing:30, servingName:"7장쯤", protein:2.5, carbs:20, sugar:2, fat:6.5, kcal:150 },
  { cat:"간식", key:"에이스", aliases:["에이스","에이스크래커","에이스크레커","에이스 크래커"], brand:"해태", unit:"count", baseQty:1, gramsPerServing:30, servingName:"6조각", protein:2, carbs:18, sugar:3, fat:9, kcal:160 },
  { cat:"간식", key:"맛동산", aliases:["맛동산","해태 맛동산"], brand:"해태", unit:"count", baseQty:1, gramsPerServing:90, servingName:"1봉", protein:9, carbs:57, sugar:21, fat:21, kcal:450 },
  { cat:"간식", key:"참크래커", aliases:["참크래커","참크레커","참 크래커","참 크레커"], brand:"크라운", unit:"count", baseQty:1, gramsPerServing:18.7, servingName:"1봉", protein:1.7, carbs:13.3, sugar:0.5, fat:2.7, kcal:84 },
  { cat:"간식", key:"리츠 크래커", aliases:["리츠","리츠크래커","리츠 크래커","리츠크레커"], brand:"동서", unit:"count", baseQty:1, gramsPerServing:40, servingName:"1봉", protein:2, carbs:23, sugar:3, fat:12, kcal:210 },
  { cat:"간식", key:"제크", aliases:["제크","제크크래커","제크 크래커"], brand:"롯데", unit:"count", baseQty:1, gramsPerServing:50, servingName:"1봉", protein:3, carbs:33, sugar:4, fat:12, kcal:255 },
  { cat:"간식", key:"야채크래커", aliases:["야채크래커","야채크레커","야채 크래커"], brand:"롯데", unit:"count", baseQty:1, gramsPerServing:28, servingName:"1봉", protein:1.8, carbs:17.7, sugar:3, fat:7, kcal:141 },
  { cat:"간식", key:"마이쮸", aliases:["마이쮸"], unit:"count", baseQty:1, gramsPerServing:4.3, servingName:"1개", protein:0, carbs:3.7, sugar:2.8, fat:0.3, kcal:18 },
  { cat:"간식", key:"하리보 골드베렌", aliases:["하리보","골드베렌"], unit:"count", baseQty:1, gramsPerServing:100, servingName:"1봉", protein:6.9, carbs:77.4, sugar:45.6, fat:0.1, kcal:338 },
  { cat:"간식", key:"캐슈넛", aliases:["캐슈넛","캐슈너트"], unit:"gram", baseQty:100, protein:18, carbs:30, sugar:6, fat:44, kcal:570 },
  { cat:"간식", key:"육포", aliases:["육포","소고기육포"], unit:"count", baseQty:1, gramsPerServing:40, servingName:"1봉", protein:20, carbs:8, sugar:7, fat:1, kcal:120 },
  { cat:"간식", key:"김부각", aliases:["김부각"], unit:"count", baseQty:1, gramsPerServing:30, servingName:"1봉", protein:3, carbs:14, sugar:3, fat:10, kcal:160 },
  { cat:"간식", key:"팝콘", aliases:["팝콘","버터팝콘"], unit:"gram", baseQty:100, protein:9, carbs:58, sugar:1, fat:26, kcal:500 },
  { cat:"간식", key:"누룽지칩", aliases:["누룽지칩"], unit:"count", baseQty:1, gramsPerServing:60, servingName:"1봉", protein:4, carbs:45, sugar:6, fat:9, kcal:280 },
  { cat:"간식", key:"곤약젤리", aliases:["곤약젤리"], unit:"count", baseQty:1, gramsPerServing:150, servingName:"1개", protein:0, carbs:3, sugar:1.5, fat:0, kcal:10 },
  { cat:"간식", key:"단백질칩", aliases:["단백질칩","프로틴칩"], unit:"count", baseQty:1, gramsPerServing:50, servingName:"1봉", protein:13, carbs:22, sugar:2, fat:10, kcal:230 },
  { cat:"과일", key:"샤인머스캣", aliases:["샤인머스캣","샤인머스켓"], unit:"gram", baseQty:100, protein:0.6, carbs:18, sugar:16, fat:0.2, kcal:72 },
  { cat:"과일", key:"곶감", aliases:["곶감"], unit:"count", baseQty:1, gramsPerServing:40, servingName:"1개", protein:0.8, carbs:25, sugar:20, fat:0.1, kcal:100 },
  { cat:"과일", key:"냉동블루베리", aliases:["냉동블루베리"], unit:"gram", baseQty:100, protein:0.7, carbs:14, sugar:10, fat:0.3, kcal:58 },
  { cat:"기본재료", key:"연두부", aliases:["연두부"], unit:"gram", baseQty:100, protein:4.5, carbs:2, sugar:0.5, fat:2.8, kcal:50 },
  { cat:"기본재료", key:"낫토", aliases:["낫토"], unit:"count", baseQty:1, gramsPerServing:50, servingName:"1팩", protein:8, carbs:6, sugar:2, fat:4.5, kcal:95 },
  { cat:"기본재료", key:"문어(삶은)", aliases:["문어","문어숙회"], unit:"gram", baseQty:100, protein:17, carbs:1, sugar:0, fat:1, kcal:80 },
  { cat:"기본재료", key:"전복", aliases:["전복"], unit:"gram", baseQty:100, protein:14, carbs:4, sugar:0, fat:0.7, kcal:80 },
  { cat:"기본재료", key:"조개(바지락 살)", aliases:["조개","바지락","조갯살"], unit:"gram", baseQty:100, protein:11, carbs:4, sugar:0, fat:1, kcal:70 },
  { cat:"기본재료", key:"홍합(살)", aliases:["홍합"], unit:"gram", baseQty:100, protein:12, carbs:4, sugar:0, fat:2.2, kcal:85 },
  // 게 — 전부 껍데기 뺀 먹는 살 기준. 1마리 살 무게는 어림값
  { cat:"기본재료", key:"꽃게찜", aliases:["꽃게찜","꽃게","찐꽃게","삶은꽃게","게찜","찐게","게"], not:/꽃게랑/, unit:"count", baseQty:1, gramsPerServing:90, servingName:"1마리 살", protein:16, carbs:0, sugar:0, fat:1, kcal:78 },
  { cat:"기본재료", key:"대게찜", aliases:["대게찜","대게","찐대게","영덕대게"], not:/딱지/, unit:"count", baseQty:1, gramsPerServing:250, servingName:"1마리 살", protein:45, carbs:0, sugar:0, fat:2.5, kcal:215 },
  { cat:"기본재료", key:"홍게찜", aliases:["홍게찜","홍게","찐홍게"], unit:"count", baseQty:1, gramsPerServing:110, servingName:"1마리 살", protein:19, carbs:0, sugar:0, fat:1, kcal:90 },
  { cat:"기본재료", key:"킹크랩", aliases:["킹크랩","킹크랩찜","킹크랩살"], unit:"gram", baseQty:100, protein:19, carbs:0, sugar:0, fat:1.5, kcal:97 },
  { cat:"기본재료", key:"게살", aliases:["게살","꽃게살","대게살","홍게살"], not:/게살(죽|스프|수프|샐러드|샌드)/, unit:"gram", baseQty:100, protein:18, carbs:0, sugar:0, fat:1.1, kcal:87 },
  { cat:"기본재료", key:"게맛살", aliases:["게맛살","크래미"], unit:"gram", baseQty:100, protein:8, carbs:14, sugar:5, fat:0.5, kcal:95 },
  { cat:"기본재료", key:"소면(마른)", aliases:["소면"], unit:"gram", baseQty:100, protein:9, carbs:75, sugar:1, fat:1, kcal:355 },
  { cat:"기본재료", key:"곤약", aliases:["곤약"], unit:"gram", baseQty:100, protein:0.1, carbs:2.3, sugar:0, fat:0, kcal:7 },
  { cat:"기본재료", key:"곤약밥", aliases:["곤약밥"], unit:"count", baseQty:1, gramsPerServing:150, servingName:"1팩", protein:2.5, carbs:27, sugar:0, fat:0.5, kcal:120 },
  { cat:"소스·양념", key:"아보카도오일", aliases:["아보카도오일"], unit:"count", baseQty:1, gramsPerServing:14, protein:0, carbs:0, sugar:0, fat:14, kcal:124 },
  { cat:"기본재료", key:"뮤즐리", aliases:["뮤즐리"], unit:"count", baseQty:1, gramsPerServing:45, servingName:"1회(45g)", protein:5, carbs:30, sugar:8, fat:3.5, kcal:170 },
  { cat:"반찬·야채", key:"샐러드채소(믹스)", aliases:["샐러드채소","믹스채소","샐러드믹스","어린잎채소"], unit:"gram", baseQty:100, protein:1.3, carbs:3.5, sugar:1.5, fat:0.2, kcal:20 },
  { cat:"반찬·야채", key:"방울양배추", aliases:["방울양배추","미니양배추"], unit:"gram", baseQty:100, protein:3.4, carbs:9, sugar:2.2, fat:0.3, kcal:45 },
  { cat:"반찬·야채", key:"다시마(불린)", aliases:["다시마"], unit:"gram", baseQty:100, protein:1, carbs:3, sugar:0, fat:0.2, kcal:12 },
  { cat:"반찬·야채", key:"시래기나물", aliases:["시래기","시래기나물"], unit:"count", baseQty:1, gramsPerServing:80, protein:2, carbs:6, sugar:1, fat:3, kcal:60 },
  { cat:"반찬·야채", key:"피클", aliases:["피클","오이피클"], unit:"count", baseQty:1, gramsPerServing:30, protein:0.1, carbs:6, sugar:5, fat:0, kcal:25 },
  { cat:"반찬·야채", key:"갓김치", aliases:["갓김치"], unit:"count", baseQty:1, gramsPerServing:60, protein:1.5, carbs:5, sugar:2, fat:0.4, kcal:30 },
  { cat:"술·안주", key:"소맥", aliases:["소맥"], unit:"count", baseQty:1, gramsPerServing:200, servingName:"1잔", protein:0.5, carbs:4.5, sugar:0, fat:0, kcal:106, vol:{ "잔|컵":200 } },
  { cat:"술·안주", key:"똥집튀김", aliases:["똥집튀김","닭똥집튀김"], unit:"count", baseQty:1, gramsPerServing:300, protein:50, carbs:30, sugar:2, fat:36, kcal:650 },
  { cat:"술·안주", key:"황도(통조림)", aliases:["황도","복숭아통조림"], unit:"count", baseQty:1, gramsPerServing:150, protein:0.6, carbs:30, sugar:27, fat:0.1, kcal:120 },
];
const KOREAN_NUM = { "한":1, "하나":1, "두":2, "세":3, "네":4, "다섯":5, "여섯":6 };
const COUNT_UNITS = "마리|개|조각|스쿱|공기|인분|줄|봉지|봉|잔|캔|알|모|덩이|덩어리|장|판|쪽|컵|병|팩|그릇|접시|스푼|숟갈|큰술|작은술|주먹|쌈|점|개입";

// 세그먼트에서 "수량"을 통합 추출. 지원: 1/3, 3분의 1, 0.5, 1.5, 두개반, 2개반, 반, 두 개
// 반환: 숫자 or null(수량 표현 없음)
function extractQty(segment, unitPattern) {
  const U = unitPattern;
  let m;
  // 1) 분수 + 단위: "1/3마리", "2 / 3 개"
  m = segment.match(new RegExp(`(\\d+)\\s*/\\s*(\\d+)\\s*(?:${U})`));
  if (m) return parseInt(m[1],10) / parseInt(m[2],10);
  // 2) 한글 분수: "3분의 1(마리)" — 단위 없어도 인정
  m = segment.match(/(\d+)\s*분의\s*(\d+)/);
  if (m) return parseInt(m[2],10) / parseInt(m[1],10);
  // 3) 숫자+단위+반: "2개반", "1마리반" → n + 0.5
  m = segment.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:${U})\\s*반`));
  if (m) return parseFloat(m[1]) + 0.5;
  // 4) 한글숫자+단위+반: "두개반" → 2.5
  for (const [word, val] of Object.entries(KOREAN_NUM)) {
    if (new RegExp(`${word}\\s*(?:${U})\\s*반`).test(segment)) return val + 0.5;
  }
  // 5) 소수/정수 + 단위: "0.5개", "1.5조각", "3마리"
  m = segment.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:${U})`));
  if (m) return parseFloat(m[1]);
  // 6) 반 + 단위: "반마리", "반 공기"
  if (new RegExp(`반\\s*(?:${U})`).test(segment)) return 0.5;
  // 7) 한글숫자 + 단위: "두개", "세 조각"
  for (const [word, val] of Object.entries(KOREAN_NUM)) {
    if (new RegExp(`${word}\\s*(?:${U})`).test(segment)) return val;
  }
  // 8) 단위 없는 분수/소수 (음식명 뒤 숫자만): "계란 1/2", "계란 0.5"
  m = segment.match(/\s(\d+)\s*\/\s*(\d+)\s*$/);
  if (m) return parseInt(m[1],10) / parseInt(m[2],10);
  m = segment.match(/\s(0\.\d+|\d+\.\d+)\s*$/);
  if (m) return parseFloat(m[1]);
  return null;
}

// 카테고리별 1인분(1개) 평균 무게(g) — count 음식에 g 단위 입력 시 환산용 근사치
const DEFAULT_GRAMS_BY_CAT = {
  "한식":350, "국·탕":450, "면류":500, "분식":300, "중식":350, "일식":350, "아시안":350,
  "샐러드·건강식":250, "고기·구이":150, "치킨":780, "버거":230, "피자":120, "빵류":90,
  "편의점":200, "카페":355, "음료":350, "술·안주":300, "간식":60, "디저트":100,
  "반찬·야채":80, "과일":150, "유제품·보충제":250, "기본재료":100, "기타":300,
  // 소스·양념이 빠져 있어 300g(기타 기본값)으로 잡히고 있었다.
  // 케찹 1인분이 300g이 되면서 "밥숟가락 20큰술" 같은 안내가 나왔다. 1큰술 기준으로 바로잡는다.
  "소스·양념":15,
};

// ===== 계량 기준점 (눈대중 도우미) =====
// "얼마나 먹었는지" 감을 잡기 위한 일상 기준. 손은 항상 가지고 다니고 체격에 비례해서 꽤 쓸만하다.
export const HAND_GUIDE = [
  { icon:"✊", name:"주먹 1개",   amount:"밥 1공기 ≈ 210g", note:"탄수화물 — 밥·면·감자", grams:210 },
  { icon:"🤚", name:"손바닥 1개", amount:"고기·생선 ≈ 100g", note:"단백질 — 손가락 뺀 두께 포함", grams:100 },
  { icon:"👍", name:"엄지 1개",   amount:"기름·버터 ≈ 15g",  note:"지방 — 견과류는 한 줌 ≈ 30g", grams:15 },
  { icon:"🤲", name:"두 손 가득", amount:"잎채소 ≈ 70g",     note:"채소 — 익히면 부피가 줄어요", grams:70 },
];
// 집에 흔한 그릇·도구 기준
export const CONTAINER_GUIDE = [
  { name:"밥공기(공깃밥)", amount:"밥 210g", grams:210 },
  { name:"국그릇 가득",     amount:"400~450ml", grams:420 },
  { name:"종이컵",         amount:"180ml", grams:180 },
  { name:"머그컵",         amount:"250ml", grams:250 },
  { name:"밥숟가락",       amount:"약 15g (1큰술)", grams:15 },
  { name:"티스푼",         amount:"약 5g (1작은술)", grams:5 },
];
// 카테고리별로 "보통 1인분이 이 정도" — 새 음식 등록할 때 감을 잡는 용도
export const CAT_PORTION_HINT = {
  "한식":"백반 한 그릇 ≈ 350g", "국·탕":"국그릇 하나 ≈ 420g (찌개·탕은 뚝배기 ≈ 500g)", "면류":"라면·국수 1인분 ≈ 500g",
  "분식":"떡볶이 1인분 ≈ 300g", "중식":"짜장면 한 그릇 ≈ 350g", "일식":"덮밥 하나 ≈ 350g",
  "샐러드·건강식":"샐러드볼 하나 ≈ 250g", "고기·구이":"손바닥 크기 ≈ 100~150g",
  "치킨":"한 마리 ≈ 780g (한 조각 ≈ 90g)", "버거":"단품 하나 ≈ 230g", "피자":"한 조각 ≈ 120g",
  "빵류":"식빵 1장 ≈ 35g, 크루아상 ≈ 60g", "편의점":"도시락 하나 ≈ 400g, 삼각김밥 ≈ 100g",
  "카페":"톨 사이즈 ≈ 355ml", "음료":"캔 250ml, 페트 500ml",
  "간식":"과자 한 봉 ≈ 60g", "디저트":"조각케이크 ≈ 100g",
  "반찬·야채":"반찬 소접시 하나 ≈ 80g (잎채소는 두 손 가득 ≈ 70g)", "과일":"사과 1개 ≈ 200g, 바나나 1개 ≈ 120g",
  "유제품·보충제":"우유 1팩 200ml, 프로틴 1스쿱 ≈ 30g",
  "기본재료":"조리 전 100g 기준", "소스·양념":"1큰술 ≈ 15g",
};
// g 수치를 익숙한 것에 빗대어 설명 — "350g이 대체 얼마야?"를 풀어준다
export function portionHint(grams, cat, entry) {
  const g = Number(grams) || 0;
  if (g <= 0) return null;
  // "기타"로 저장된 직접 등록 음식은 이름으로 짐작한 종류의 눈대중을 쓴다
  if (cat === "기타" && entry && entry.custom) cat = effectiveCat(entry);

  // 국·찌개·탕은 어느 카테고리에 있든 "밥공기"가 아니라 국그릇으로 가늠한다.
  // (밥공기 210g 기준으로 말하면 미역국 450g이 '밥 2.1공기'로 들려서 감이 안 온다)
  const key = entry && entry.key ? String(entry.key) : "";
  if (cat === "국·탕" || /(국|탕|찌개|전골|국밥|스프|수프)$/.test(key)) {
    const bowls = g / 420;
    return bowls < 0.8 ? `국그릇 절반 정도` : `국그릇 약 ${bowls.toFixed(1)}그릇`;
  }

  // 기본재료에는 닭가슴살 같은 육류와 양배추 같은 채소가 섞여 있다.
  // 둘 다 "손바닥 크기"로 안내하면 채소 쪽이 터무니없이 작아 보인다
  // (잎채소 100g은 손바닥이 아니라 두 손 가득에 가깝다).
  // 카테고리로는 구분이 안 되므로 열량 밀도로 갈라준다.
  if (cat === "기본재료" && entry && entry.kcal != null) {
    const per100 = Number(entry.kcal) / (Number(entry.baseQty || 100) / 100);
    if (per100 < 60) return `두 손 가득 약 ${(g/70).toFixed(1)}번 (잎채소 기준)`;
  }
  // 우유·요거트·프로틴을 손바닥으로 재는 건 말이 안 된다
  if (cat === "유제품·보충제") {
    if (g <= 40) return `스쿱 약 ${(g/30).toFixed(1)}개`;
    return `종이컵 약 ${(g/180).toFixed(1)}컵`;
  }
  if (cat === "소스·양념") return `밥숟가락 약 ${Math.max(1, Math.round(g/15))}큰술`;
  if (cat === "카페" || cat === "음료") {
    if (g >= 300) return `종이컵 약 ${(g/180).toFixed(1)}컵`;
    return `머그컵 약 ${(g/250).toFixed(1)}컵`;
  }
  if (cat === "고기·구이" || cat === "기본재료") {
    const palms = g/100;
    return palms < 0.8 ? `손바닥 절반 정도` : `손바닥 약 ${palms.toFixed(1)}개 크기`;
  }
  if (["한식","국·탕","면류","분식","중식","일식","아시안","편의점"].includes(cat)) {
    return `밥공기 약 ${(g/210).toFixed(1)}개 분량`;
  }
  if (cat === "과일") {
    // 주먹 하나가 사과 1개(약 200g) 정도
    return g < 130 ? `바나나 1개 정도` : `주먹 약 ${(g/200).toFixed(1)}개 크기`;
  }
  if (cat === "간식" || cat === "디저트" || cat === "빵류") {
    return `두 손 오므린 정도 (${g}g)`;
  }
  if (cat === "반찬·야채") {
    // 반찬·야채 안에는 잎채소(양상추), 낱개 쌈채소(상추·깻잎), 김, 생선구이, 무침이 섞여 있다.
    // 전부 "작은 종지"로 말하면 양상추 100g이 종지 1.3개로 나온다. 모양별로 갈라서 말한다.
    if (key === "상추" || key === "깻잎") {
      const per = Number(entry && entry.gramsPerServing) || 10;
      return `잎 약 ${Math.max(1, Math.round(g/per))}장`;
    }
    if (key === "김") return `도시락김 약 ${Math.max(1, Math.round(g/4))}봉`;
    if (key.startsWith("오이(생)")) return `오이 약 ${(g/200).toFixed(1)}개 (1개 ≈ 200g)`;
    const per100 = entry && entry.kcal != null
      ? Number(entry.kcal) / (gramsPerServing(entry) / 100) : null;
    if (entry && entry.unit === "gram" && per100 != null && per100 < 40) {
      return `두 손 가득 약 ${(g/70).toFixed(1)}번 (잎채소 기준)`;
    }
    if (/구이|부침|전$|동그랑땡/.test(key)) {
      const palms = g/100;
      return palms < 0.8 ? `손바닥 절반 정도` : `손바닥 약 ${palms.toFixed(1)}개 크기`;
    }
    if (g < 25) return `밥숟가락 약 ${Math.max(1, Math.round(g/15))}큰술`;
    return `반찬 소접시 약 ${(g/80).toFixed(1)}접시`;
  }
  // 그 외는 가장 가까운 기준으로
  if (g < 20) return `밥숟가락 약 ${Math.max(1, Math.round(g/15))}큰술`;
  if (g < 120) return `손바닥 약 ${(g/100).toFixed(1)}개 크기`;
  return `밥공기 약 ${(g/210).toFixed(1)}개 분량`;
}

// 이 음식의 "1인분(1개/1회분)"이 몇 g인지 반환. 명시값 > 밥 등 gramsPerUnit > 카테고리 평균 순.
export function gramsPerServing(entry) {
  if (!entry) return 300;
  if (entry.gramsPerServing) return entry.gramsPerServing;
  if (entry.unit === "gram") return entry.baseQty;
  if (entry.gramsPerUnit) return entry.gramsPerUnit;
  // 직접 등록한 음식은 카테고리를 "기타"로 둔 채 저장되는 일이 많다.
  // 그러면 멸치볶음·김치 같은 반찬도 기타 기본값 300g이 1인분이 된다.
  // 이름으로 비슷한 기본 음식을 찾아 그 무게를 쓰고, 없으면 이름 끝말로 종류를 짐작한다.
  if (entry.custom) {
    const ref = similarDbEntry(entry.key);
    if (ref) return gramsPerServing(ref);
    const c = (!entry.cat || entry.cat === "기타" || entry.cat === "내 음식") ? guessCatFromName(entry.key) : entry.cat;
    if (c && DEFAULT_GRAMS_BY_CAT[c]) return DEFAULT_GRAMS_BY_CAT[c];
  }
  return DEFAULT_GRAMS_BY_CAT[entry.cat] || 300;
}

// 이름 끝말로 음식 종류 짐작 (직접 등록한 음식의 1인분 무게·눈대중 안내용)
const SIDE_DISH_RE = /(반찬|김치|깍두기|겉절이|소박이|나물|무침|볶음|조림|장조림|장아찌|젓갈|자반|부침|전|묵|샐러드|피클|단무지)$/;
const SOUP_RE = /(국|탕|찌개|전골|국밥)$/;
const SAUCE_RE = /(소스|드레싱|케찹|케첩|마요|머스타드|된장|고추장|쌈장|간장|양념)$/;
export function guessCatFromName(name) {
  const n = String(name || "").replace(/\s+/g, "").replace(/\(.*?\)/g, "");
  if (!n) return null;
  if (SAUCE_RE.test(n)) return "소스·양념";
  if (SOUP_RE.test(n)) return "국·탕";
  if (SIDE_DISH_RE.test(n)) return "반찬·야채";
  return null;
}
// 직접 등록한 음식 이름과 거의 같은 기본 DB 음식 (예: "엄마 멸치볶음" → 멸치볶음)
// 이름의 절반 이상을 덮는 별칭 중 가장 긴 것. 볶음밥처럼 뒤에 다른 말이 붙어 종류가 바뀌는 경우를 피하려고
// 별칭이 이름의 끝부분과 맞을 때만 쓴다.
const _similarCache = new Map();
function similarDbEntry(name) {
  const n = String(name || "").toLowerCase().replace(/\s+/g, "").replace(/\(.*?\)/g, "");
  if (!n) return null;
  if (_similarCache.has(n)) return _similarCache.get(n);
  let best = null, bestLen = 0;
  for (const e of FOOD_DB) {
    for (const a of [e.key, ...(e.aliases || [])]) {
      const an = String(a).toLowerCase().replace(/\s+/g, "").replace(/\(.*?\)/g, "");
      if (an.length < 2 || an.length * 2 < n.length) continue;
      if (n.endsWith(an) && an.length > bestLen) { best = e; bestLen = an.length; }
    }
  }
  _similarCache.set(n, best);
  return best;
}
export function effectiveCat(entry) {
  if (!entry) return "기타";
  if (entry.custom && (!entry.cat || entry.cat === "기타" || entry.cat === "내 음식")) {
    const ref = similarDbEntry(entry.key);
    if (ref) return ref.cat;
    return guessCatFromName(entry.key) || "기타";
  }
  return entry.cat;
}

// 1인분이 '여러 알'이거나 '반 개'인 음식 — "딸기 10알"을 10인분으로 세지 않게 낱개 무게(g)로 계산한다
const PIECE_G = {
  "딸기": { "알|개": 15 }, "포도": { "알|개": 6.7, "송이": 400 }, "샤인머스캣": { "알|개": 13, "송이": 500 },
  "블루베리": { "알|개": 1.4 }, "체리": { "알|개": 8.3 }, "방울토마토": { "알|개": 15, only: /방울/ },
  "배": { "개": 600 }, "망고": { "개": 330 }, "자몽": { "개": 246 }, "석류": { "개": 300 },
  "파인애플": { "조각": 18.75 }, "멜론": { "조각": 100 }, "유부초밥": { "개|알": 200 / 6 }, "맘스터치 할라피뇨너겟": { "조각|개": 65 / 4 },
  "크래커": { "장|개|조각": 4.3 }, "에이스": { "장|개|조각": 5 }, "참크래커": { "장|개|조각": 4 }, "리츠 크래커": { "장|개|조각": 3.3 },
  "카스테라": { "봉|봉지": 35 }, "갈릭디핑소스": { "개|컵|통": 25 }, "치즈소스": { "개|컵|통": 25 }, "탕수육 소스": { "국자": 60, "종지|그릇": 80 }, "양념소갈비": { "대": 60, "점|조각": 20 }, "간장마늘소갈비": { "대": 60, "점|조각": 20 }, "잡채": { "젓가락|젓갈": 25, "인분|그릇": 200 },
  "맛동산": { "개|조각|알": 4.5 }, "대게찜": { "개|쪽|조각": 15, only: /다리/ },
  "제크": { "장|개|조각": 3.3 }, "야채크래커": { "장|개|조각": 4 },
};
// 술: "소주 2병", "맥주 500 3캔", "생맥 1000cc", "막걸리 반병" — 전체 ml로 바꿔 1회분으로 나눈다
function volFactor(segment, entry) {
  const seg = segment.replace(/0\.0+|(?:일품진로|화요)\s*(?:25|17|41)(?!\d)|\d+\s*도(?![가-힣])/g, " ");
  const per = entry.gramsPerServing;
  if (/\d\s*(?:k?g|그램)/i.test(seg)) return null;
  const lm = seg.match(/(\d+(?:\.\d+)?)\s*(?:리터|L(?![a-z]))/i);
  const mm = !lm && seg.match(/(?<![\d.])(\d{2,4})\s*(?:ml|cc|씨씨|밀리)|(?<![\d.])(\d{3,4})(?![\d.])/i);
  const ml = lm ? parseFloat(lm[1]) * 1000 : mm ? Number(mm[1] || mm[2]) : null;
  const rest = lm ? seg.replace(lm[0], " ") : mm ? seg.replace(mm[0], " ") : seg;
  for (const [u, v] of Object.entries(entry.vol)) {
    const n = new RegExp(`(?:${u})`).test(rest) ? extractQty(rest, u) : null;
    if (n > 0) return n * (ml || v) / per;
  }
  if (!ml) return null;
  const n = extractQty(rest, COUNT_UNITS);
  return (n > 0 ? n : 1) * ml / per;
}
function pieceFactor(segment, entry) {
  if (entry.vol && !entry.custom) return volFactor(segment, entry);
  const P = !entry.custom && PIECE_G[entry.key];
  if (!P || (P.only && !P.only.test(segment)) || /\d\s*(?:k?g|그램)/i.test(segment)) return null;
  for (const [u, g] of Object.entries(P)) {
    if (u === "only" || !new RegExp(`(?:${u})`).test(segment.replace(entry.key, ""))) continue;
    const n = extractQty(segment, u);
    if (n > 0) return (n * g) / (entry.gramsPerServing || entry.baseQty) * (entry.unit === "gram" ? (entry.gramsPerServing || entry.baseQty) / entry.baseQty : 1);
  }
  return null;
}

function parseAmountForEntry(segment, entry) {
  const pf = pieceFactor(segment, entry);
  if (pf != null) return pf;
  if (entry.unit === "gram") {
    // 그램 단위: kg → g 순으로, 분수도 지원 ("1/2kg")
    let m = segment.match(/(\d+)\s*\/\s*(\d+)\s*kg/i);
    if (m) return (parseInt(m[1],10)/parseInt(m[2],10)*1000) / entry.baseQty;
    m = segment.match(/(\d+(?:\.\d+)?)\s*kg/i);
    if (m) return (parseFloat(m[1]) * 1000) / entry.baseQty;
    m = segment.match(/(\d+(?:\.\d+)?)\s*(?:g|그램)/i);
    if (m) return parseFloat(m[1]) / entry.baseQty;
    // g 단위 음식인데 "인분/개" 등으로 말한 경우 → 기준량(baseQty)을 1인분으로 간주
    // 예: 닭가슴살(100g 기준) 2인분 → 200g
    const qtyG = extractQty(segment, COUNT_UNITS);
    if (qtyG != null && qtyG > 0) return qtyG * (entry.gramsPerServing || entry.baseQty) / entry.baseQty;
    return 1;
  }
  // count 기반이지만 그램으로 말한 경우 — gramsPerUnit(정확) → 카테고리 평균(근사) 순으로 환산
  // 예: 제육볶음(1인분≈350g) 200g → 0.57인분
  const perUnit = entry.gramsPerServing || entry.gramsPerUnit || DEFAULT_GRAMS_BY_CAT[entry.cat] || 300;
  let gm = segment.match(/(\d+)\s*\/\s*(\d+)\s*kg/i);
  if (gm) return (parseInt(gm[1],10)/parseInt(gm[2],10)*1000) / perUnit;
  gm = segment.match(/(\d+(?:\.\d+)?)\s*kg/i);
  if (gm) return (parseFloat(gm[1]) * 1000) / perUnit;
  gm = segment.match(/(\d+(?:\.\d+)?)\s*(?:g|그램)(?![a-z])/i);
  if (gm) return parseFloat(gm[1]) / perUnit;
  // 음료를 ml·L로 말한 경우 — 1회 용량(liquidMl, 없으면 1회분 무게)으로 나눈다. 예: 포카리스웨트 245ml → 0.49병
  const perMl = entry.liquidMl || perUnit;
  gm = segment.match(/(\d+(?:\.\d+)?)\s*(?:ml|mL|밀리)/);
  if (gm) return parseFloat(gm[1]) / perMl;
  gm = segment.match(/(\d+(?:\.\d+)?)\s*(?:l|L|리터)(?![a-z])/);
  if (gm) return parseFloat(gm[1]) * 1000 / perMl;
  const qty = extractQty(segment, COUNT_UNITS);
  if (qty != null && qty > 0) return qty / entry.baseQty;
  return 1; // 수량 언급 없으면 기본 1회분
}

function matchEntry(segment, entries) {
  return matchEntryLen(segment, entries).entry;
}
function matchEntryLen(segment, entries) {
  const segNorm = segment.toLowerCase().replace(/\s+/g, "");
  let best = null, bestLen = 0;
  for (const entry of entries) {
    if (entry.not && entry.not.test(segNorm)) continue;
    for (const alias of entry.aliases) {
      const aNorm = alias.toLowerCase().replace(/\s+/g, "");
      // "게" 한 글자는 스파게티·바게트에 걸리므로 "게 2마리"처럼 따로 쓴 경우만
      if (aNorm === "게" && !/^게(\d|한|두|세|네|반|$)/.test(segNorm)) continue;
      // "럼"(크럼블)·"진"(진미채)도 "럼 2잔"처럼 술로 쓴 경우만
      if ((aNorm === "럼" || aNorm === "진") && !/^[럼진](?:(?:\d+|한|두|세|네|반)(?:잔|샷|병|ml)|$)/.test(segNorm)) continue;
      // 공백 제거 후 포함 여부로 매칭 (더 긴 별칭 우선)
      if (segNorm.includes(aNorm) && aNorm.length > bestLen) { best = entry; bestLen = aNorm.length; }
    }
  }
  return { entry: best, len: bestLen };
}

// 자연어 텍스트를 세그먼트로 나눠 로컬 DB에서 매칭되는 만큼 즉시(무료) 계산.
// customEntries: 사용자가 직접 추가한 음식 목록 (기본 DB보다 우선 매칭)
// 매칭 안 된 부분은 unmatched로 반환해서 AI 보완 또는 직접입력으로 유도.
const TOPPING_ADD_RE = /\+?\s*[가-힣]+?\s*(?:사리)?\s*\d*\s*개?\s*추가|\+\s*[가-힣]+\s*\d*/g;
export function lookupLocalFoods(text, customEntries = []) {
  const overrideKeys = new Set(customEntries.map((e)=>e.key));
  const all = [...customEntries, ...FOOD_DB.filter((e)=>!overrideKeys.has(e.key))];
  const segments = text.split(/[,\n·、]/).map((s) => s.trim()).filter(Boolean);
  const matched = [];
  const unmatched = [];
  for (const seg0 of segments) {
    // "소스 적게"의 '적게'가 면 양으로 읽히지 않게
    const seg = seg0.replace(/소스\s*적게/g, "소스 조금");
    // "목살 기름제거 200g" — 기름 뺀 표현은 떼고 찾은 뒤, 기름 뺀 값으로 바꾼다
    const drained = DRAIN_RE.test(seg);
    // "짜장면 곱빼기" — 양 표현은 떼고 찾은 뒤 중국집 면이면 양을 반영한다
    const pk = PORTION_LARGE_RE.test(seg) ? "large" : PORTION_SMALL_RE.test(seg) ? "small" : "normal";
    let segM = drained ? seg.replace(DRAIN_RE, " ") : seg;
    if (pk !== "normal") segM = segM.replace(PORTION_LARGE_RE, " ").replace(PORTION_SMALL_RE, " ");
    // "라면 계란 추가" — 토핑 표현은 음식 찾기 전에 떼어 둔다 (계란이 음식으로 잡히지 않게)
    let held = "";
    if (/라면|사발|너구리|탕면|떡볶이|마라/.test(segM)) {
      segM = segM.replace(TOPPING_ADD_RE, (m) => { held += " " + m; return " "; });
    }
    // "빅맥 감자 L" — 감자 사이즈는 떼어 둔다 (감자가 음식으로 잡히지 않게)
    segM = segM.replace(/(?:케이준\s*)?감자\s*(?:S|M|L|라지|중)(?![a-z])/gi, (m) => { held += " " + m; return " "; });
    // "하이볼 2캔"은 잔이 아니라 캔 제품
    segM = segM.replace(/(?<!캔\s*)하이볼(?=\s*(?:\d+|한|두|세|네)?\s*캔)/, "캔하이볼");
    segM = segM.replace(/\s+/g, " ").trim();
    // 기름을 뺐다고 했으면 양념 메뉴(예: 양념 돼지갈비)보다 생고기 부위를 먼저 찾는다
    // 단, 더 정확히 맞는 일반 항목(예: 돼지안심)이 있으면 그쪽을 따른다.
    let entry0 = matchEntry(segM, all);
    if (drained) {
      const plain = matchEntryLen(segM, all);
      const raw = matchEntryLen(segM, all.filter(canDrain).map((e) =>
        ({ ...e, aliases: [...e.aliases, e.key.replace(/\(.*?\)/g, "").trim()] })));
      if (raw.entry && raw.len >= plain.len) entry0 = raw.entry;
    }
    if (!entry0) { unmatched.push(seg); continue; }
    let entry = applyPortion(drained ? applyDrain(entry0, "drained") : entry0, pk);
    if (canSplit(entry)) {
      const sp = parseSplit(segM, entry0);
      entry = applySplit(entry, sp.pieces, sp.broth);
      segM = sp.rest;
    }
    // 밥 양·토핑·세트·술 양·과일 크기·남김 (foodMods.js)
    {
      const md = parseMods(`${segM} ${held}`, entry0);
      if (Object.keys(md.sel).length) entry = applyMods(entry, md.sel, entry0);
      segM = md.rest;
    }
    const mult = parseAmountForEntry(segM, entry);
    matched.push({
      name: seg,
      protein: Math.round(entry.protein * mult),
      carbs: Math.round(entry.carbs * mult),
      sugar: Math.round(entry.sugar * mult),
      fat: Math.round(entry.fat * mult),
      kcal: Math.round(entry.kcal * mult),
      liquidMl: entry.liquidMl ? (entry.fixedLiquid ? entry.liquidMl : Math.round(entry.liquidMl * mult)) : 0,
    });
  }
  return { matched, unmatched };
}

// 브랜드/메뉴명으로 로컬 DB 검색 (외식 탭에서 API 키 없을 때 폴백용)
export function localBrandSearch(text, customEntries = []) {
  const all = [...customEntries, ...FOOD_DB];
  const q = text.trim();
  if (!q) return [];
  return all.filter((e) =>
    (e.brand && (q.includes(e.brand) || e.brand.includes(q))) ||
    e.aliases.some((a) => q.includes(a) || a.includes(q))
  );
}

// ===== 카테고리 묶음 (가로 스크롤 대신 2단계로) =====
// 24개를 한 줄에 늘어놓으면 뒤쪽이 안 보여서, 큰 갈래로 먼저 고르게 한다.
export const CATEGORY_GROUPS = [
  { key:"집밥",   icon:"🍚", color:"#FF9A5C", cats:["한식","반찬·야채","국·탕","분식"] },
  { key:"외식",   icon:"🍜", color:"#F7C325", cats:["면류","중식","일식","아시안","고기·구이","샐러드·건강식"] },
  { key:"배달·패스트푸드", icon:"🍗", color:"#FF7B72", cats:["치킨","버거","피자"] },
  { key:"간식·음료", icon:"🍫", color:"#B9A2FF", cats:["간식","디저트","빵류","카페","음료","술·안주","편의점"] },
  { key:"재료·보충제", icon:"💪", color:"#4FC27E", cats:["기본재료","유제품·보충제","과일","소스·양념"] },
];
export const CAT_ICON = {
  "한식":"🍚","반찬·야채":"🥬","국·탕":"🍲","분식":"🌭","면류":"🍜","중식":"🥟","일식":"🍣",
  "아시안":"🍛","고기·구이":"🥩","샐러드·건강식":"🥗","치킨":"🍗","버거":"🍔","피자":"🍕",
  "간식":"🍪","디저트":"🍰","빵류":"🥐","카페":"☕","음료":"🥤","술·안주":"🍺","편의점":"🏪",
  "기본재료":"🥚","유제품·보충제":"🥛","과일":"🍎","소스·양념":"🧂","기타":"🍽","내 음식":"⭐",
};
export const catIcon = (c)=> CAT_ICON[c] || "🍽";
// 각 카테고리에 몇 개가 들어있는지 (헛클릭 방지용 배지)
export function categoryCounts(customEntries = []) {
  const out = {};
  const overrideKeys = new Set(customEntries.map((e)=>e.key));
  for (const e of FOOD_DB) { if (overrideKeys.has(e.key)) continue; out[e.cat] = (out[e.cat]||0)+1; }
  for (const e of customEntries) { const c = normCat(e); out[c] = (out[c]||0)+1; }
  out["내 음식"] = customEntries.length;
  return out;
}
// 기록한 음식 이름으로 카테고리 사용 횟수를 센다 — 자주 쓰는 분류를 앞에 두기 위함
export function categoryUsage(schedule, customEntries = []) {
  const overrideKeys = new Set(customEntries.map((e)=>e.key));
  const nameToCat = new Map();
  for (const e of [...customEntries, ...FOOD_DB.filter((x)=>!overrideKeys.has(x.key))]) {
    const c = normCat(e);
    nameToCat.set(String(e.key).trim(), c);
    for (const a of (e.aliases||[])) nameToCat.set(String(a).trim(), c);
  }
  const counts = {};
  for (const dk of Object.keys(schedule||{})) {
    for (const f of (schedule[dk]?.foods || [])) {
      const raw = String(f.name||"").trim();
      // "닭가슴살 1.5인분"처럼 뒤에 수량이 붙는 경우까지 잡는다
      let cat = nameToCat.get(raw);
      if (!cat) {
        for (const [k, v] of nameToCat) {
          if (raw.startsWith(k)) { cat = v; break; }
        }
      }
      if (cat) counts[cat] = (counts[cat]||0) + 1;
    }
  }
  return counts;
}

// 영양 기준 빠른 필터 — 카테고리보다 이게 더 쓸모 있을 때가 많다
export const NUTRI_FILTERS = [
  { key:"highProtein", label:"고단백", icon:"🥩", color:"#4FC27E",
    desc:"100kcal당 단백질 10g 이상", test:(e)=> e.kcal>0 && (e.protein/e.kcal*100) >= 10 },
  { key:"lowCal", label:"저칼로리", icon:"🪶", color:"#6FB9F2",
    desc:"1회분 150kcal 이하", test:(e)=> e.kcal>0 && e.kcal <= 150 },
  { key:"lowFat", label:"저지방", icon:"💧", color:"#7FAEFF",
    desc:"지방이 전체 칼로리의 25% 이하", test:(e)=> e.kcal>0 && (e.fat*9/e.kcal) <= 0.25 },
  { key:"lowSugar", label:"저당", icon:"🚫", color:"#FF9BB8",
    desc:"1회분 당류 5g 이하", test:(e)=> (e.sugar||0) <= 5 },
];
// 단백질 효율 — 같은 칼로리로 단백질을 얼마나 얻는지 (벌크·컷 모두에서 유용)
export const proteinPer100kcal = (e)=> (e.kcal>0 ? Math.round(e.protein/e.kcal*100*10)/10 : 0);

// 내 음식 등록 시 선택 가능한 카테고리 목록
export const CATEGORIES = ["기본재료", "유제품·보충제", "한식", "반찬·야채", "국·탕", "면류", "분식", "중식", "일식", "아시안", "치킨", "버거", "피자", "빵류", "샐러드·건강식", "고기·구이", "과일", "소스·양념", "편의점", "카페", "음료", "술·안주", "디저트", "간식", "기타"];

// 사용자가 이름+영양성분을 입력해 만드는 커스텀 음식 항목 생성 헬퍼
// cat: 사용자가 고른 카테고리 (없으면 "기타")
export function makeCustomEntry({ name, cat, protein, carbs, sugar, fat, kcal, liquidMl, fixedLiquid, gramsPerServing }) {
  const e = { cat: cat || "기타", key: name, aliases: [name], unit: "count", baseQty: 1, protein, carbs, sugar, fat, kcal, custom: true };
  if (liquidMl && liquidMl > 0) { e.liquidMl = liquidMl; if (fixedLiquid) e.fixedLiquid = true; }
  if (gramsPerServing && gramsPerServing > 0) e.gramsPerServing = gramsPerServing; // 1인분이 몇 g인지 직접 지정
  return e;
}

// 예전 버전에서 저장된 커스텀 음식(cat이 "내 음식")을 "기타"로 보정
const normCat = (e) => (e.custom && (!e.cat || e.cat === "내 음식") ? "기타" : e.cat);

// 음식 탭 전용: 기본 DB + 내 음식을 합쳐서 검색/필터링
// category === "내 음식" 이면 내가 등록한 것만, 그 외에는 해당 카테고리(내 음식 포함)로 필터.
// 검색용 정규화: 공백 제거 + 소문자
const normSearch = (s) => (s||"").toLowerCase().replace(/\s+/g, "");

// 한글 초성 추출 (예: "제육볶음" → "ㅈㅇㅂㅇ")
const CHO = ["ㄱ","ㄲ","ㄴ","ㄷ","ㄸ","ㄹ","ㅁ","ㅂ","ㅃ","ㅅ","ㅆ","ㅇ","ㅈ","ㅉ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"];
const toChosung = (s) => {
  let out = "";
  for (const ch of (s||"")) {
    const code = ch.charCodeAt(0) - 0xAC00;
    if (code >= 0 && code < 11172) out += CHO[Math.floor(code/588)];
    else out += ch;
  }
  return out;
};

export function searchAllFoods(query = "", customEntries = [], category = null) {
  const overrideKeys = new Set(customEntries.map((e)=>e.key));
  const all = [...customEntries, ...FOOD_DB.filter((e)=>!overrideKeys.has(e.key))];
  const qRaw = query.replace(DRAIN_RE, " ").trim();
  const q = normSearch(qRaw);
  const isChosungQuery = /^[ㄱ-ㅎ]+$/.test(qRaw.replace(/\s+/g,"")); // 초성만 입력한 경우
  const scored = [];
  for (const e of all) {
    if (category === "내 음식") { if (!e.custom) continue; }
    else if (category && normCat(e) !== category) continue;
    if (!q) { scored.push([0, e]); continue; }

    const fields = [e.key, e.brand||"", ...e.aliases];
    let score = -1;
    for (const f of fields) {
      const nf = normSearch(f);
      if (!nf) continue;
      if (nf === q) { score = Math.max(score, 100); break; }         // 완전일치
      if (nf.startsWith(q)) score = Math.max(score, 80);              // 시작일치
      else if (nf.includes(q)) score = Math.max(score, 60);          // 부분포함
      // 초성 검색
      if (isChosungQuery && toChosung(nf).includes(qRaw.replace(/\s+/g,""))) score = Math.max(score, 40);
    }
    if (score >= 0) scored.push([score, e]);
  }
  // 점수 높은 순, 동점이면 원래 순서 유지
  return scored.sort((a,b)=> b[0]-a[0]).map(([,e])=>e);
}


// 1회 제공량 표기 (카테고리별 자연스러운 단위로)
const SERVING_BY_CAT = {
  "치킨": "1마리 기준",
  "피자": "1조각 기준",
  "버거": "1개 기준",
  "빵류": "1개 기준",
  "카페": "1잔 기준",
  "음료": "1잔 기준",
  "간식": "1개 기준",
  "편의점": "1개 기준",
  "유제품·보충제": "1회분 기준",
  "분식": "1인분 기준",
  "중식": "1인분 기준",
  "일식": "1인분 기준",
  "아시안": "1인분 기준",
  "샐러드·건강식": "1인분 기준",
  "반찬·야채": "1인분 기준",
  "국·탕": "1인분 기준",
  "면류": "1인분 기준",
  "고기·구이": "1인분 기준",
  "과일": "1회분 기준",
  "소스·양념": "1큰술 기준",
  "디저트": "1개 기준",
  "술·안주": "1인분 기준",
};
// 음식별 세는 단위 — 카테고리 기본값(1개/1인분)이 어색한 것만
const SERVING_NAME = {
  "식빵":"1장", "통밀빵":"1장", "바게트":"1조각", "상추":"1장", "깻잎":"1장", "김":"1봉",
  "김밥":"1줄", "참치김밥":"1줄", "치즈김밥":"1줄", "편의점 김밥":"1줄",
  "양꼬치":"1꼬치", "닭꼬치":"1꼬치", "소고기꼬치":"1꼬치", "떡꼬치":"1꼬치", "소시지꼬치":"1꼬치", "어묵":"1꼬치",
  "치킨너겟":"1조각", "만두":"1개", "튀김":"1개", "견과류믹스":"1봉",
  "바나나":"1개", "사과":"1개", "아보카도":"1개",
  "소주":"1잔", "위스키":"1샷", "맥주":"1캔", "콜라":"1캔", "제로콜라":"1캔", "사이다":"1캔", "제로사이다":"1캔",
  "에너지드링크":"1캔", "제로에너지드링크":"1캔", "과일소주":"1병", "청하":"1병",
};
// 마시는 것 — ml로 표기
const DRINK_RE = /콜라|사이다|주스|우유|음료|맥주|소주|막걸리|와인|하이볼|위스키|청하|사케|고량주|칵테일|에이드|라떼|드링크|쉐이크|두유|콤부차|스무디|보리차|탄산수|식혜|수정과|코코넛워터|아메리카노|에스프레소|콜드브루|카푸치노|마끼아또|핫초코|(차|티)$/;
export function isDrinkEntry(entry) {
  if (!entry) return false;
  if (entry.cat === "음료" || entry.cat === "카페" || entry.liquidMl > 0) return true;
  if (entry.cat === "소스·양념") return false;
  return entry.unit !== "gram" && DRINK_RE.test(entry.key || "");
}
export function servingLabel(entry) {
  if (entry.unit === "gram") return `${entry.baseQty}g 기준`;
  const g = gramsPerServing(entry);
  const drink = isDrinkEntry(entry);
  let unitWord;
  if (entry.servingName) unitWord = entry.servingName;
  else if (SERVING_NAME[entry.key]) unitWord = SERVING_NAME[entry.key];
  else if (entry.custom) unitWord = "1인분";
  else if (entry.cat === "소스·양념") unitWord = g < 10 ? "1작은술" : "1큰술";
  else if (entry.cat === "술·안주") unitWord = drink ? "1잔" : "1인분";
  else if (drink && entry.cat !== "편의점") unitWord = "1잔";
  else unitWord = (SERVING_BY_CAT[entry.cat] || "1인분 기준").replace(/\s*기준$/, "").replace(/\(.*\)$/, "");
  // 직접 정한 값은 정확히, 카테고리 평균이면 ≈
  const exact = drink ? !!(entry.liquidMl || entry.gramsPerServing) : !!entry.gramsPerServing;
  const amount = drink ? `${entry.liquidMl || g}ml` : `${g}g`;
  return `${unitWord}(${exact ? "" : "≈"}${amount}) 기준`;
}

// 목록에 표시할 카테고리명 (예전 "내 음식" 저장분은 "기타"로)
export function displayCat(entry) {
  return normCat(entry);
}

// ================= 치킨 부위 보정 =================
// 치킨은 같은 무게라도 어느 부위를 먹었느냐로 조성이 꽤 달라진다.
// 그렇다고 메뉴마다 부위별 항목을 따로 만들면 목록이 세 배가 되고, 신메뉴가 나올 때마다
// 또 만들어야 한다. 그래서 메뉴 값은 그대로 두고 부위 비율만 곱해 어림잡는다.
//
// 계수 근거: 튀긴 조각은 대략 살코기 70% + 튀김옷 30%.
//   가슴살 생 100g = 단백질 23g / 지방 1g
//   다리살 생 100g = 단백질 19g / 지방 11g
// 튀김옷(탄수·당류)은 부위와 무관하므로 건드리지 않고, 단백질과 지방만 조정한다.
// 조정 뒤 칼로리는 탄단지에서 다시 계산해 앞뒤가 맞게 한다.
export const CHICKEN_PARTS = [
  { k:"all",    label:"전체",   desc:"부위 안 가림",        p:1,    f:1    },
  { k:"breast", label:"가슴살", desc:"단백질↑ 지방↓",       p:1.10, f:0.71 },
  { k:"leg",    label:"다리살", desc:"지방↑",               p:0.90, f:1.29 },
];

export const isChicken = (e) => !!e && e.cat === "치킨";

// 부위를 반영한 영양값을 돌려준다. part가 "all"이거나 치킨이 아니면 원본 그대로.
export function applyChickenPart(e, partKey) {
  const part = CHICKEN_PARTS.find(x => x.k === partKey);
  // 치킨이 아닌 항목에까지 계수가 먹으면 조용히 틀린 값이 들어간다.
  // UI에서 치킨만 노출하고 있지만, 함수 자체도 안전하게 막아둔다.
  if (!e || !part || part.k === "all" || !isChicken(e)) return e;
  const protein = Math.round(Number(e.protein || 0) * part.p * 10) / 10;
  const fat = Math.round(Number(e.fat || 0) * part.f * 10) / 10;
  const carbs = Number(e.carbs || 0);
  // 칼로리를 그대로 두면 탄단지 합과 어긋나므로 다시 계산한다
  const kcal = Math.round(protein * 4 + carbs * 4 + fat * 9);
  return { ...e, protein, fat, kcal };
}


// ================= 고기 기름 제거 옵션 =================
// 굽기 전 생고기 무게로 적고, 구우며 녹아 나온 기름을 따라 버린 경우.
// 부위마다 "기름 뺀" 항목을 따로 두면 목록이 두 배가 되므로, 치킨 부위처럼 옵션으로 보정한다.
//
// 녹아 나오는 지방 비율(어림값) — 100g당 지방량 기준
//   25g 이상(삼겹·오겹·차돌·우삼겹·살치 등) 35% / 15~24g(목살·갈비살·등심) 25% / 10~14g(앞다리·채끝·부챗살) 15%
//   10g 미만(안심·우둔·뒷다리·사태)은 빠지는 기름이 거의 없어 옵션을 보여주지 않는다.
// 단백질은 육즙으로 3% 정도 빠진다고 본다. 탄수·당류는 0이라 그대로.
export const DRAIN_OPTIONS = [
  { k:"raw",     label:"기름 그대로" },
  { k:"drained", label:"기름 뺌" },
];
export const DRAIN_RE = /기름\s*(?:제거|뺀|뺌|빼고|빼서|빼기|빼)/;
const DRAIN_MEAT_RE = /삼겹|목살|항정|갈매기|가브리|앞다리|뒷다리|오겹|갈비|등심|안심|채끝|차돌|부챗|살치|토시|우삼겹|양지|사태|우둔|오리|양고기|양갈비|대창|막창|곱창|스테이크|베이컨|스팸|닭다리|닭날개/;
// 양념·국물·밥이 섞인 메뉴는 녹아 나온 기름만 따로 버릴 수 없어서 뺀다 (양념갈비, 곱창볶음, 제육덮밥 …)
const DRAIN_EXCLUDE_RE = /양념|볶음|김치|주꾸미|쭈꾸미|낙지|탕|찌개|덮밥|정식|비빔|버거|피자|샌드|김밥|꼬치|수육|보쌈|족발/;
// 100g당 지방 — 1인분(개수) 음식은 1인분 무게로 환산한다
const fatPer100 = (e) => {
  const g = e.unit === "gram" ? Number(e.baseQty || 100) : gramsPerServing(e);
  return Number(e.fat || 0) * 100 / (g || 100);
};
export function drainFraction(e) {
  const f = fatPer100(e);
  return f >= 25 ? 0.35 : f >= 15 ? 0.25 : f >= 10 ? 0.15 : 0;
}
// 옵션을 보여줄 항목: 굽는 고기(생고기 g 또는 구이 1인분), 양념 없음, 지방 10g/100g 이상
export function canDrain(e) {
  if (!e) return false;
  if (!["기본재료", "고기·구이", "한식", "반찬·야채"].includes(e.cat)) return false;
  const key = String(e.key || "");
  if (!DRAIN_MEAT_RE.test(key) && !(e.cat === "한식" && key === "곱창")) return false;
  if (DRAIN_EXCLUDE_RE.test(key)) return false;
  // 양념이 없으면 탄수화물이 거의 없다 (g 단위 100g당 1g, 1인분은 5g 이하)
  if (Number(e.carbs || 0) > (e.unit === "gram" ? 1 : 5)) return false;
  return drainFraction(e) > 0;
}
// ===== 중국집 면 양 선택 (적게 / 보통 / 곱빼기) =====
// 중국집 면은 곱빼기가 흔하고 양 차이가 커서, 짜장면·짬뽕류에만 옵션을 둔다.
// 곱빼기는 보통 면이 1.5배쯤 늘어난다고 본다 (가게마다 1.3~1.6배).
export const PORTION_OPTIONS = [
  { k:"small",  label:"적게",   mult:0.8 },
  { k:"normal", label:"보통",   mult:1 },
  { k:"large",  label:"곱빼기", mult:1.5 },
];
export const PORTION_LARGE_RE = /곱\s*빼기|곱\s*배기|곱빽/;
export const PORTION_SMALL_RE = /적게|소짜/;
const CN_NOODLE_RE = /짜장면|자장면|짬뽕|간짜장|울면|기스면|중국냉면|사천짜장|쟁반짜장/;
const CN_NOODLE_EXCLUDE_RE = /라면|순두부|밥|소스|떡볶이|탕/;
export function canPortion(e) {
  if (!e || e.unit === "gram") return false;
  const k = String(e.key || "");
  return CN_NOODLE_RE.test(k) && !CN_NOODLE_EXCLUDE_RE.test(k);
}
export function applyPortion(e, k) {
  const o = PORTION_OPTIONS.find((x) => x.k === k);
  if (!o || o.mult === 1 || !canPortion(e)) return e;
  const m = o.mult, r = (v) => Math.round(Number(v || 0) * m * 10) / 10;
  return { ...e, protein:r(e.protein), carbs:r(e.carbs), sugar:r(e.sugar), fat:r(e.fat),
           kcal:Math.round(Number(e.kcal || 0) * m), gramsPerServing:Math.round(gramsPerServing(e) * m) };
}
export const portionLabel = (k) => (k === "large" ? " (곱빼기)" : k === "small" ? " (적게)" : "");

// ===== 국물·조각 나누기 (뼈해장국·감자탕·갈비탕·라면·짬뽕·국밥 등) =====
// 한 그릇 = 조각(뼈·갈빗대) × 개수 + 건더기 + 국물. 국물은 다/반/조금/안 먹음 중에서 고른다.
// 건더기를 따로 적지 않은 음식은 "전체 − 국물 − 조각"을 건더기로 본다 (기본값이 원래 1그릇 값과 같게).
// 모두 어림값: 국물 칼로리는 국물에 녹은 기름·수프·양념 기준.
const M = (g, protein, carbs, sugar, fat, kcal) => ({ g, protein, carbs, sugar, fat, kcal });
const BONE = M(40, 10, 0, 0, 6.5, 100);            // 돼지등뼈 1조각, 발라 먹는 살 약 40g
const RIB  = M(40, 10, 0, 0, 7.5, 110);            // 소갈비 1대, 먹는 살 약 40g
const RAMEN_BROTH = M(450, 2, 8, 2, 8, 110);       // 봉지라면 국물(수프·유성스프·면에서 빠진 기름)
const BEEF_BROTH = M(450, 8, 2, 0, 8, 110);        // 설렁탕·곰탕 사골 국물
export const SPLIT = {
  "뼈해장국":   { piece:{ name:"뼈", unit:"조각", opts:[2,3,4,5,6], def:3, m:BONE },
                 solids:M(170, 4, 18, 3, 2.5, 110), broth:M(500, 8, 10, 3, 14, 200) },
  "감자탕":     { piece:{ name:"뼈", unit:"조각", opts:[2,3,4,5,6], def:3, m:BONE },
                 solids:M(200, 4, 26, 3, 3.5, 150), broth:M(500, 8, 10, 3, 14, 200) },
  "갈비탕":     { piece:{ name:"갈빗대|갈비대|갈비", unit:"대", opts:[2,3,4,5], def:3, m:RIB },
                 solids:M(120, 1, 12, 2, 0.5, 60), broth:M(500, 6, 3, 0, 10.5, 130) },
  "삼계탕":     { broth:M(400, 10, 2, 0, 11.5, 150) },
  "라면":       { broth:RAMEN_BROTH },
  "신라면":     { broth:RAMEN_BROTH },
  "진라면 매운맛": { broth:RAMEN_BROTH },
  "짬뽕라면":   { broth:RAMEN_BROTH },
  "컵라면":     { broth:M(300, 1, 5, 1.5, 5, 70) },
  "짬뽕":       { broth:M(500, 5, 10, 3, 14.5, 190) },
  "마라탕":     { broth:M(400, 3, 6, 2, 20, 220) },
  "부대찌개":   { broth:M(300, 5, 8, 3, 12, 160) },
  "국밥":       { broth:M(450, 6, 3, 0.5, 12.5, 150) },
  "돼지국밥":   { broth:M(450, 7, 3, 0.5, 14.5, 170) },
  "순댓국":     { broth:M(450, 6, 4, 0.5, 13.5, 160) },
  "콩나물국밥": { broth:M(450, 4, 5, 1.5, 2.5, 60) },
  "설렁탕":     { broth:BEEF_BROTH },
  "곰탕":       { broth:BEEF_BROTH },
  "닭곰탕":     { broth:M(450, 7, 2, 0, 7, 100) },
  // 국·찌개·면 — 국물 칩 (국물 1그릇 어림값)
  "너구리": { broth:RAMEN_BROTH },
  "울면": { broth:M(450, 4, 10, 2, 6, 110) },
  "밀면": { broth:M(350, 2, 12, 8, 0.3, 56) },
  "김치찌개": { broth:M(200, 3, 4, 1.5, 5, 73) },
  "참치김치찌개": { broth:M(200, 3, 4, 1.5, 7, 91) },
  "된장찌개": { broth:M(200, 3, 4, 1.5, 2, 46) },
  "순두부찌개": { broth:M(200, 3, 3, 1, 6.5, 82) },
  "고추장찌개": { broth:M(200, 2, 8, 4, 4.5, 80) },
  "냉면": { broth:M(350, 2, 12, 8, 0.3, 56) },
  "물냉면": { broth:M(300, 2, 12, 8, 0.3, 56) },
  "막국수": { broth:M(250, 1, 10, 6, 0.3, 47) },
  "쫄쫄이국수": { broth:M(250, 1, 10, 6, 0.3, 47) },
  "쌀국수": { broth:M(350, 5, 3, 1, 4, 68) },
  "우동": { broth:M(350, 2, 8, 3, 0.5, 45) },
  "칼국수": { broth:M(350, 4, 5, 1, 3.5, 67) },
  "잔치국수": { broth:M(300, 3, 4, 1, 1, 37) },
  "떡국": { broth:M(300, 5, 3, 0.5, 4, 68) },
  "수제비": { broth:M(300, 4, 5, 1, 2.5, 58) },
  "국수전골": { broth:M(300, 4, 5, 1, 3.5, 67) },
  "컵우동": { broth:M(170, 1, 6, 2, 1.5, 41) },
  "떡만둣국": { broth:M(400, 6, 3, 0.5, 5, 81) },
  "라멘": { broth:M(350, 8, 8, 2, 18, 226) },
  "돈코츠라멘": { broth:M(400, 9, 6, 1, 18.5, 226) },
  "미소라멘": { broth:M(400, 7, 10, 3, 12, 176) },
  "콩국수": { broth:M(300, 14, 14, 4, 15, 247) },
  "미역국": { broth:M(300, 3, 3, 0.5, 4, 60) },
  "북엇국": { broth:M(300, 4, 2, 0.5, 3, 51) },
  "콩나물국": { broth:M(300, 2, 3, 1, 1.2, 31) },
  "김치콩나물국": { broth:M(300, 2, 4, 1, 1.8, 40) },
  "된장국": { broth:M(300, 3, 5, 2, 2, 50) },
  "미소된장국": { broth:M(150, 2.5, 3.5, 1.5, 1.2, 35) },
  "즉석국": { broth:M(200, 2, 4, 1.5, 1.8, 40) },
  "육개장": { broth:M(400, 6, 5, 1, 12, 152) },
  "추어탕": { broth:M(400, 10, 8, 1, 8.5, 148) },
  "어묵탕": { broth:M(300, 4, 5, 2, 4.5, 76) },
  "어묵탕(안주)": { broth:M(250, 4, 5, 2, 4.5, 76) },
  "매운탕": { broth:M(300, 5, 5, 1.5, 4.5, 80) },
  "동태탕": { broth:M(300, 5, 4, 1, 2.5, 58) },
  "꽃게탕": { broth:M(300, 5, 5, 1.5, 2, 58) },
  "해물탕": { broth:M(300, 6, 5, 1.5, 2.5, 66) },
  "알탕": { broth:M(300, 5, 4, 1, 3.5, 67) },
  "짬뽕순두부": { broth:M(300, 4, 6, 2, 9, 121) },
};
export const BROTH_OPTIONS = [
  { k:"all",    label:"국물 다", f:1 },
  { k:"half",   label:"반",      f:0.5 },
  { k:"little", label:"조금",    f:0.25 },
  { k:"none",   label:"안 먹음", f:0 },
];
const NUT = ["g", "protein", "carbs", "sugar", "fat", "kcal"];
// 표에 없는 음식(내 음식 포함)은 이름으로 컵라면·봉지라면을 알아본다.
// 국물 값은 그 음식 칼로리에 비례해 잡는다: 컵라면은 약 18%(390kcal에 70), 봉지라면은 약 22%(500kcal에 110).
const NOT_SOUPY_RE = /볶음|비빔|짜장|짜파|볶이|스파게|까르보|불닭|쫄면|건면\s*비빔/;
const CUP_RE = /사발면|컵라면|큰사발|왕뚜껑|컵누들|용기면|큰컵|소컵|컵\s*(?:신라면|진라면|너구리|짬뽕|라면)|(?:신라면|진라면|너구리|짬뽕|육개장|김치)\s*컵/;
const BAG_RE = /라면|탕면|너구리|안성탕면|진짬뽕|짬뽕면|사리곰탕|육개장면|우육탕면/;
const scaleM = (m, f) => M(Math.round(m.g * f), +(m.protein * f).toFixed(1), +(m.carbs * f).toFixed(1), +(m.sugar * f).toFixed(1), +(m.fat * f).toFixed(1), Math.round(m.kcal * f));
const CUP_BROTH = M(300, 1, 5, 1.5, 5, 70);
export function splitCfg(e) {
  if (!e) return null;
  if (SPLIT[e.key]) return SPLIT[e.key];
  const name = `${e.key || ""} ${e.name || ""} ${(e.aliases || []).join(" ")}`;
  if (NOT_SOUPY_RE.test(name) || !(Number(e.kcal) > 150)) return null;
  if (CUP_RE.test(name)) return { broth: scaleM(CUP_BROTH, e.kcal / 390), inferred: true };
  if (BAG_RE.test(name)) return { broth: scaleM(RAMEN_BROTH, e.kcal / 500), inferred: true };
  return null;
}
export const canSplit = (e) => !!splitCfg(e);
export const splitDefault = (e) => ({ pieces: splitCfg(e)?.piece?.def ?? 0, broth: "all" });
// 건더기 = 따로 적은 값, 없으면 원래 1그릇 − 국물 − 기본 조각
function solidsOf(e, cfg) {
  if (cfg.solids) return cfg.solids;
  const base = { g: gramsPerServing(e), protein: e.protein, carbs: e.carbs, sugar: e.sugar, fat: e.fat, kcal: e.kcal };
  const pc = cfg.piece ? cfg.piece.def : 0;
  const o = {};
  for (const k of NUT) o[k] = Math.max(0, base[k] - cfg.broth[k] - (cfg.piece ? cfg.piece.m[k] * pc : 0));
  return o;
}
export function applySplit(e, pieces, brothK = "all") {
  const cfg = splitCfg(e);
  if (!cfg) return e;
  const n = cfg.piece ? (pieces ?? cfg.piece.def) : 0;
  const f = (BROTH_OPTIONS.find((x) => x.k === brothK) || BROTH_OPTIONS[0]).f;
  const sol = solidsOf(e, cfg);
  const sum = (k) => Math.round(((cfg.piece ? cfg.piece.m[k] * n : 0) + sol[k] + cfg.broth[k] * f) * 10) / 10;
  return { ...e, protein:sum("protein"), carbs:sum("carbs"), sugar:sum("sugar"), fat:sum("fat"),
           kcal:Math.round(sum("kcal")),
           // 건면 무게로 적힌 컵라면(예: 86g)은 국물 무게를 빼면 안 맞으니 원래 무게를 둔다
           gramsPerServing: gramsPerServing(e) < cfg.broth.g ? gramsPerServing(e) : Math.round(sum("g")) };
}
export function splitLabel(e, pieces, brothK) {
  const cfg = splitCfg(e);
  if (!cfg) return "";
  const parts = [];
  if (cfg.piece && pieces != null && pieces !== cfg.piece.def)
    parts.push(cfg.piece.unit === "대" ? `${pieces}대` : `${cfg.piece.name.split("|")[0]}${pieces}`);
  if (brothK && brothK !== "all") parts.push(brothK === "none" ? "국물 X" : `국물 ${(BROTH_OPTIONS.find((x)=>x.k===brothK)||{}).label}`);
  return parts.length ? ` (${parts.join("·")})` : "";
}
// "뼈해장국 뼈4 국물반", "갈비탕 4대 국물 조금", "라면 국물x", "감자탕 2조각 건더기만"
const BROTH_RE = /국물\s*(다|전부|반|조금|약간|안\s*먹음|안먹|x|X|없이|0)|건더기만/;
export function parseSplit(seg, e) {
  const cfg = splitCfg(e);
  let pieces = cfg?.piece ? cfg.piece.def : 0, broth = "all", rest = seg;
  if (!cfg) return { pieces, broth, rest };
  if (cfg.piece) {
    const re = new RegExp(`(?:${cfg.piece.name})\\s*(\\d+)\\s*(?:개|조각|대|덩이)?|(\\d+)\\s*(?:${cfg.piece.unit}|덩이)`);
    const bm = rest.match(re);
    if (bm) { pieces = Math.min(10, Math.max(1, Number(bm[1] || bm[2]))); rest = rest.replace(re, " "); }
  }
  const rm = rest.match(BROTH_RE);
  if (rm) {
    const w = (rm[1] || "건더기만").replace(/\s/g, "");
    broth = /반/.test(w) ? "half" : /조금|약간/.test(w) ? "little" : /다|전부/.test(w) ? "all" : "none";
    rest = rest.replace(BROTH_RE, " ");
  }
  return { pieces, broth, rest: rest.replace(/\s+/g, " ").trim() };
}

export function applyDrain(e, k) {
  if (k !== "drained" || !canDrain(e)) return e;
  const fr = drainFraction(e);
  const P = Number(e.protein || 0), F = Number(e.fat || 0);
  const protein = Math.round(P * 0.97 * 10) / 10;
  const fat = Math.round(F * (1 - fr) * 10) / 10;
  const kcal = Math.round(Number(e.kcal || 0) - (F - fat) * 9 - (P - protein) * 4);
  return { ...e, protein, fat, kcal };
}
