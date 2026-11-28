const sql = require('../backend/node_modules/mssql');
const fs = require('fs');
const path = require('path');

const config = {
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD || '',
  server: process.env.DB_SERVER || 'localhost',
  port: parseInt(process.env.DB_PORT, 10) || 1433,
  database: process.env.DB_NAME || 'SmartMealVN',
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
};

// Hàm loại bỏ GO và tách các batch lệnh SQL
function splitSqlBatches(sqlString) {
  return sqlString
    .replace(/\r\n/g, '\n')
    .split(/\n\s*GO\s*\n/i)
    .map((b) => b.trim())
    .filter((b) => b.length > 0 && !/^USE\s+/i.test(b));
}

async function run() {
  console.log('--- BẮT ĐẦU NẠP PROCEDURES VÀ SEED DATA VÀO DATABASE SMARTMEALVN ---');
  let pool;
  try {
    pool = await sql.connect(config);
    console.log('✓ Kết nối SQL Server thành công!');

    // 0. Bổ sung cột Cuisine cho bảng Recipes nếu chưa có
    console.log('Đang kiểm tra và thêm cột Cuisine cho Recipes...');
    await pool.request().query(`
      IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'Recipes' AND COLUMN_NAME = 'Cuisine')
      BEGIN
          ALTER TABLE Recipes ADD Cuisine NVARCHAR(50) NOT NULL CONSTRAINT DF_Recipes_Cuisine DEFAULT 'Vietnam';
      END
    `);
    console.log('✓ Cột Cuisine đã sẵn sàng!');

    // 1. Thực thi các Stored Procedures trong thư mục database/procedures
    const procDir = path.join(__dirname, '..', 'database', 'procedures');
    if (fs.existsSync(procDir)) {
      const procFiles = fs.readdirSync(procDir).filter((f) => f.endsWith('.sql'));
      for (const file of procFiles) {
        console.log(`Đang chạy procedure: ${file}...`);
        const content = fs.readFileSync(path.join(procDir, file), 'utf8');
        const batches = splitSqlBatches(content);
        for (const batch of batches) {
          try {
            await pool.request().query(batch);
          } catch (batchErr) {
            console.error(`  Lỗi trong batch của ${file}:`, batchErr.message);
          }
        }
        console.log(`  ✓ Đã nạp ${file} thành công!`);
      }
    }

    // 2. Chạy Seed Script phong phú, thực tế
    console.log('Đang nạp Master Seed Data (Món ăn thế giới, Tủ lạnh, Siêu thị, Thực đơn tuần, Chi tiêu)...');
    
    // Nạp thêm nguyên liệu phong phú
    await pool.request().query(`
      SET IDENTITY_INSERT Ingredients OFF;
      IF NOT EXISTS (SELECT 1 FROM Ingredients WHERE IngredientCode = 'ING_BO_BAP')
      INSERT INTO Ingredients (IngredientCode, IngredientName, Category, DefaultUnit, CaloriesPer100g, ProteinPer100g, CarbsPer100g, FatPer100g, AveragePriceVND, IsVegetarian, AllergenId)
      VALUES 
      ('ING_BO_BAP', N'Thịt bò thăn bắp hoa Úc', N'Thịt cá', 'g', 215, 26.0, 0.0, 12.0, 240000, 0, NULL),
      ('ING_CA_HOI', N'Phi lê cá hồi tươi Na Uy', N'Thịt cá', 'g', 208, 20.0, 0.0, 13.0, 320000, 0, NULL),
      ('ING_CA_DIEU_HONG', N'Phi lê cá diêu hồng tươi', N'Thịt cá', 'g', 128, 20.1, 0.0, 4.5, 95000, 0, NULL),
      ('ING_SUA_TUOI', N'Sữa tươi tiệt trùng không đường', N'Trứng sữa', 'ml', 62, 3.2, 4.8, 3.5, 32000, 1, 3),
      ('ING_RAU_CAI', N'Rau cải ngọt thủy canh', N'Rau củ', 'g', 16, 1.5, 2.5, 0.2, 25000, 1, NULL),
      ('ING_BONG_CAI', N'Bông cải xanh Đà Lạt (Broccoli)', N'Rau củ', 'g', 34, 2.8, 6.6, 0.4, 45000, 1, NULL),
      ('ING_KHOAI_LANG', N'Khoai lang mật Nhật hấp', N'Đồ khô & Tinh bột', 'g', 86, 1.6, 20.1, 0.1, 28000, 1, NULL),
      ('ING_QUINOA', N'Hạt diêm mạch Quinoa hữu cơ', N'Đồ khô & Tinh bột', 'g', 368, 14.1, 64.2, 6.1, 140000, 1, NULL);
    `);

    // Cập nhật các món hiện có gán Cuisine = 'Vietnam'
    await pool.request().query(`
      UPDATE Recipes SET Cuisine = 'Vietnam' WHERE Cuisine IS NULL OR Cuisine = '';
    `);

    // Nạp kho món ăn thế giới vào bảng Recipes
    await pool.request().query(`
      IF NOT EXISTS (SELECT 1 FROM Recipes WHERE RecipeCode = 'JP001')
      INSERT INTO Recipes (RecipeCode, RecipeName, Description, MealType, TotalCalories, TotalProteinG, TotalCarbsG, TotalFatG, EstimatedCostVND, CookingTimeMinutes, Difficulty, Cuisine, IsVegetarian, CookingInstructions)
      VALUES
      ('JP001', N'Cơm gà Teriyaki kiểu Nhật kèm bắp cải thái sợi', N'Món Nhật truyền thống giàu protein nạc', 'Lunch', 540, 44, 65, 10, 36000, 20, 'Easy', 'Japan', 0, N'Ức gà áp chảo sốt tương mirin gừng, ăn kèm cơm trắng và bắp cải giòn.'),
      ('JP002', N'Trứng cuộn rong biển Tamagoyaki đậu hũ non', N'Món ăn thanh nhẹ phục hồi cơ', 'Breakfast', 360, 24, 18, 14, 24000, 12, 'Easy', 'Japan', 1, N'Đánh trứng cùng đậu hũ non nghiền, cuộn lớp rong biển nướng vàng đều.'),
      ('KR001', N'Cơm trộn Bibimbap ức gà xé sốt cay ngọt Gochujang', N'Đậm đà phong vị Hàn Quốc', 'Lunch', 580, 46, 75, 12, 38000, 25, 'Medium', 'Korea', 0, N'Trộn cơm với ức gà, nấm xào, cà rốt, giá đỗ và tương ớt Gochujang.'),
      ('KR002', N'Canh rong biển bò băm đậu hũ non Hàn Quốc (Miyeokguk)', N'Thanh lọc cơ thể, bổ máu', 'Dinner', 320, 28, 15, 8, 30000, 18, 'Easy', 'Korea', 0, N'Nấu rong biển khô ngâm nở với thịt bò băm, thả đậu hũ non cắt khối vào.'),
      ('IT001', N'Mỳ Ý sốt bò băm Bolognese nguyên cám cà chua bi', N'Carbs chuyển hóa chậm chuẩn gymer', 'Lunch', 580, 46, 74, 14, 42000, 25, 'Medium', 'Mediterranean', 0, N'Luộc mỳ Ý nguyên cám al dente, đảo sốt thịt bò băm cà chua bi oregano.'),
      ('IT002', N'Salad cá ngừ ngâm dầu Địa Trung Hải hạt Quinoa & Oliu', N'Chất béo tốt Omega-3 cho tim mạch', 'Dinner', 420, 38, 28, 14, 38000, 15, 'Easy', 'Mediterranean', 0, N'Trộn cá ngừ cùng hạt Quinoa chín, quả oliu, xà lách và sốt dầu olive chanh vàng.'),
      ('US001', N'Bò bít tết thăn lưng sốt tiêu đen măng tây khoai tây nghiền', N'Protein đỉnh cao cho ngày tập nặng', 'Lunch', 620, 52, 45, 20, 65000, 20, 'Medium', 'Western', 0, N'Áp chảo thăn bò bơ tỏi 3 phút mỗi mặt, rưới sốt tiêu đen ăn kèm khoai tây nghiền.'),
      ('TH001', N'Canh Tom Yum ức gà nấm thơm nồng lá chanh sả cốt dừa', N'Chua cay kích thích vị giác', 'Dinner', 390, 38, 16, 12, 34000, 20, 'Medium', 'Thai', 0, N'Đun sôi nước dùng sả gừng lá chanh, thả ức gà và nấm vào nêm chua cay.'),
      ('TH002', N'Pad Thái chay sợi gạo lứt xào đậu hũ non sốt me', N'Món chay Thái Lan thanh đạm', 'Lunch', 430, 26, 68, 8, 25000, 15, 'Easy', 'Thai', 1, N'Xào bánh phở lứt với đậu hũ non chiên, giá hẹ và sốt me chua ngọt ít đường.'),
      ('MX001', N'Burrito Bowl ức gà xé, đậu đen hữu cơ & bơ tươi Guacamole', N'Hương vị Mexico bùng nổ năng lượng', 'Lunch', 560, 48, 62, 16, 42000, 20, 'Easy', 'Mexico', 0, N'Xếp ức gà ướp thì là xé sợi, đậu đen, ngô ngọt và bơ tươi lên cơm lứt.');
    `);

    // Nạp Store_Locations
    await pool.request().query(`
      IF NOT EXISTS (SELECT 1 FROM Store_Locations WHERE StoreCode = 'BHX')
      INSERT INTO Store_Locations (StoreCode, StoreName, StoreType, Address) VALUES
      ('BHX', N'Bách Hóa Xanh (Thịt cá tươi & Trứng giá rẻ nhất)', 'Supermarket', N'34 Đường Số 8, P. Linh Trung, TP. Thủ Đức'),
      ('CHO', N'Chợ Dân Sinh (Rau củ tươi & Đồ chay rẻ hơn 30%)', 'LocalMarket', N'Đường Kha Vạn Cân, TP. Thủ Đức'),
      ('WIN', N'WinMart+ (Đồ khô, Ngũ cốc & Gia vị tiện lợi)', 'ConvenienceStore', N'120 Võ Văn Ngân, TP. Thủ Đức'),
      ('COOP', N'Co.opmart (Siêu thị bình ổn giá thực phẩm)', 'Supermarket', N'Xa lộ Hà Nội, Hiệp Phú, TP. Thủ Đức');
    `);

    // Nạp Store_Prices
    await pool.request().query(`
      DELETE FROM Store_Prices;
      INSERT INTO Store_Prices (StoreId, IngredientId, PriceVND, Unit) 
      SELECT s.StoreId, i.IngredientId, 
        CASE 
          WHEN s.StoreCode = 'BHX' AND i.Category = N'Thịt cá' THEN ROUND(i.AveragePriceVND * 0.92, 0)
          WHEN s.StoreCode = 'CHO' AND i.Category IN (N'Rau củ', N'Đồ chay') THEN ROUND(i.AveragePriceVND * 0.72, 0)
          WHEN s.StoreCode = 'WIN' AND i.Category = N'Đồ khô & Tinh bột' THEN ROUND(i.AveragePriceVND * 0.95, 0)
          ELSE i.AveragePriceVND
        END,
        i.DefaultUnit
      FROM Store_Locations s
      CROSS JOIN Ingredients i;
    `);

    // Nạp Virtual_Pantry_Items (Tủ Lạnh Ảo thật của User 1)
    await pool.request().query(`
      DELETE FROM Virtual_Pantry_Items WHERE UserId = 1;

      DECLARE @idUcGa INT = (SELECT TOP 1 IngredientId FROM Ingredients WHERE IngredientCode = 'ING_UC_GA');
      DECLARE @idDauHu INT = (SELECT TOP 1 IngredientId FROM Ingredients WHERE IngredientCode = 'ING_DAU_HU');
      DECLARE @idSuaTuoi INT = (SELECT TOP 1 IngredientId FROM Ingredients WHERE IngredientCode = 'ING_SUA_TUOI');
      DECLARE @idRauCai INT = (SELECT TOP 1 IngredientId FROM Ingredients WHERE IngredientCode = 'ING_RAU_CAI');
      DECLARE @idTrungGa INT = (SELECT TOP 1 IngredientId FROM Ingredients WHERE IngredientCode = 'ING_TRUNG_GA');
      DECLARE @idBoBap INT = (SELECT TOP 1 IngredientId FROM Ingredients WHERE IngredientCode = 'ING_BO_BAP');
      DECLARE @idCaHoi INT = (SELECT TOP 1 IngredientId FROM Ingredients WHERE IngredientCode = 'ING_CA_HOI');
      DECLARE @idGaoLut INT = (SELECT TOP 1 IngredientId FROM Ingredients WHERE IngredientCode = 'ING_GAO_LUT');
      DECLARE @idYenMach INT = (SELECT TOP 1 IngredientId FROM Ingredients WHERE IngredientCode = 'ING_YEN_MACH');

      INSERT INTO Virtual_Pantry_Items (UserId, IngredientId, Compartment, CurrentQuantity, InitialQuantity, Unit, PurchaseDate, ExpiryDate, IsFinished)
      VALUES
      -- Ngăn mát: 2 món cận date 1 ngày (Zero-Waste khẩn cấp)
      (1, @idUcGa, 'CoolChiller', 200, 500, 'g', CAST(DATEADD(DAY, -2, SYSUTCDATETIME()) AS DATE), CAST(DATEADD(DAY, 1, SYSUTCDATETIME()) AS DATE), 0),
      (1, @idDauHu, 'CoolChiller', 150, 300, 'g', CAST(DATEADD(DAY, -2, SYSUTCDATETIME()) AS DATE), CAST(DATEADD(DAY, 1, SYSUTCDATETIME()) AS DATE), 0),
      (1, @idSuaTuoi, 'CoolChiller', 20, 200, 'ml', CAST(DATEADD(DAY, -4, SYSUTCDATETIME()) AS DATE), CAST(DATEADD(DAY, 2, SYSUTCDATETIME()) AS DATE), 0),
      (1, @idRauCai, 'CoolChiller', 150, 300, 'g', CAST(DATEADD(DAY, -2, SYSUTCDATETIME()) AS DATE), CAST(DATEADD(DAY, 2, SYSUTCDATETIME()) AS DATE), 0),
      (1, @idTrungGa, 'CoolChiller', 6, 10, N'quả', CAST(DATEADD(DAY, -3, SYSUTCDATETIME()) AS DATE), CAST(DATEADD(DAY, 5, SYSUTCDATETIME()) AS DATE), 0),
      
      -- Ngăn đông
      (1, @idBoBap, 'Freezer', 500, 1000, 'g', CAST(DATEADD(DAY, -5, SYSUTCDATETIME()) AS DATE), CAST(DATEADD(DAY, 25, SYSUTCDATETIME()) AS DATE), 0),
      (1, @idCaHoi, 'Freezer', 300, 500, 'g', CAST(DATEADD(DAY, -3, SYSUTCDATETIME()) AS DATE), CAST(DATEADD(DAY, 20, SYSUTCDATETIME()) AS DATE), 0),

      -- Tủ khô
      (1, @idGaoLut, 'DryPantry', 800, 1000, 'g', CAST(DATEADD(DAY, -15, SYSUTCDATETIME()) AS DATE), CAST(DATEADD(DAY, 90, SYSUTCDATETIME()) AS DATE), 0),
      (1, @idYenMach, 'DryPantry', 500, 1000, 'g', CAST(DATEADD(DAY, -10, SYSUTCDATETIME()) AS DATE), CAST(DATEADD(DAY, 120, SYSUTCDATETIME()) AS DATE), 0);
    `);

    // Nạp Kế Hoạch Tuần (Weekly_Meal_Plans & Meal_Plan_Items)
    await pool.request().query(`
      DELETE FROM Meal_Plan_Items WHERE PlanId IN (SELECT PlanId FROM Weekly_Meal_Plans WHERE UserId = 1);
      DELETE FROM Weekly_Meal_Plans WHERE UserId = 1;

      DECLARE @Today DATE = CAST(SYSUTCDATETIME() AS DATE);
      DECLARE @Monday DATE = DATEADD(DAY, 1 - DATEPART(WEEKDAY, @Today), @Today);
      DECLARE @Sunday DATE = DATEADD(DAY, 7, @Monday);

      INSERT INTO Weekly_Meal_Plans (UserId, WeekStartDate, WeekEndDate, TotalEstimatedCostVND, Status, GeneratedByAI)
      VALUES (1, @Monday, @Sunday, 498000, 'Confirmed', 1);

      DECLARE @PlanId INT = SCOPE_IDENTITY();

      DECLARE @rYenMach INT = (SELECT TOP 1 RecipeId FROM Recipes WHERE RecipeCode = 'REC002');
      DECLARE @rUcGa INT = (SELECT TOP 1 RecipeId FROM Recipes WHERE RecipeCode = 'REC001');
      DECLARE @rDauHuChay INT = (SELECT TOP 1 RecipeId FROM Recipes WHERE RecipeCode = 'REC003');
      DECLARE @rTeriyaki INT = (SELECT TOP 1 RecipeId FROM Recipes WHERE RecipeCode = 'JP001');
      DECLARE @rBibimbap INT = (SELECT TOP 1 RecipeId FROM Recipes WHERE RecipeCode = 'KR001');
      DECLARE @rMiY INT = (SELECT TOP 1 RecipeId FROM Recipes WHERE RecipeCode = 'IT001');
      DECLARE @rPadThai INT = (SELECT TOP 1 RecipeId FROM Recipes WHERE RecipeCode = 'TH002');
      DECLARE @rBurrito INT = (SELECT TOP 1 RecipeId FROM Recipes WHERE RecipeCode = 'MX001');
      DECLARE @rBoBitTet INT = (SELECT TOP 1 RecipeId FROM Recipes WHERE RecipeCode = 'US001');

      -- Thứ 2
      INSERT INTO Meal_Plan_Items (PlanId, MealDate, DayOfWeek, LunarDateStr, MealSession, RecipeId, IsVegetarian, IsCookedAndEaten, EstimatedCostVND) VALUES
      (@PlanId, @Monday, 2, N'12/10 ÂL', 'Breakfast', @rYenMach, 0, 1, 18000),
      (@PlanId, @Monday, 2, N'12/10 ÂL', 'Lunch', @rUcGa, 0, 1, 32000),
      (@PlanId, @Monday, 2, N'12/10 ÂL', 'Dinner', @rDauHuChay, 1, 1, 22000),

      -- Thứ 3
      (@PlanId, DATEADD(DAY, 1, @Monday), 3, N'13/10 ÂL', 'Breakfast', @rYenMach, 0, 1, 18000),
      (@PlanId, DATEADD(DAY, 1, @Monday), 3, N'13/10 ÂL', 'Lunch', @rBibimbap, 0, 1, 38000),
      (@PlanId, DATEADD(DAY, 1, @Monday), 3, N'13/10 ÂL', 'Dinner', @rTeriyaki, 0, 1, 36000),

      -- Thứ 4
      (@PlanId, DATEADD(DAY, 2, @Monday), 4, N'14/10 ÂL', 'Breakfast', @rYenMach, 0, 1, 18000),
      (@PlanId, DATEADD(DAY, 2, @Monday), 4, N'14/10 ÂL', 'Lunch', @rUcGa, 0, 1, 32000),
      (@PlanId, DATEADD(DAY, 2, @Monday), 4, N'14/10 ÂL', 'Dinner', @rDauHuChay, 1, 0, 22000),

      -- Thứ 5 (Rằm 15/10 ÂL - Ăn Chay Tịnh)
      (@PlanId, DATEADD(DAY, 3, @Monday), 5, N'15/10 ÂL (Rằm Ăn Chay)', 'Breakfast', @rYenMach, 0, 0, 18000),
      (@PlanId, DATEADD(DAY, 3, @Monday), 5, N'15/10 ÂL (Rằm Ăn Chay)', 'Lunch', @rPadThai, 1, 0, 25000),
      (@PlanId, DATEADD(DAY, 3, @Monday), 5, N'15/10 ÂL (Rằm Ăn Chay)', 'Dinner', @rDauHuChay, 1, 0, 22000),

      -- Thứ 6
      (@PlanId, DATEADD(DAY, 4, @Monday), 6, N'16/10 ÂL', 'Breakfast', @rYenMach, 0, 0, 18000),
      (@PlanId, DATEADD(DAY, 4, @Monday), 6, N'16/10 ÂL', 'Lunch', @rMiY, 0, 0, 42000),
      (@PlanId, DATEADD(DAY, 4, @Monday), 6, N'16/10 ÂL', 'Dinner', @rTeriyaki, 0, 0, 36000),

      -- Thứ 7
      (@PlanId, DATEADD(DAY, 5, @Monday), 7, N'17/10 ÂL', 'Breakfast', @rYenMach, 0, 0, 18000),
      (@PlanId, DATEADD(DAY, 5, @Monday), 7, N'17/10 ÂL', 'Lunch', @rBurrito, 0, 0, 42000),
      (@PlanId, DATEADD(DAY, 5, @Monday), 7, N'17/10 ÂL', 'Dinner', @rUcGa, 0, 0, 32000),

      -- Chủ Nhật (Tập nặng - Cheat day sạch)
      (@PlanId, DATEADD(DAY, 6, @Monday), 1, N'18/10 ÂL', 'Breakfast', @rYenMach, 0, 0, 18000),
      (@PlanId, DATEADD(DAY, 6, @Monday), 1, N'18/10 ÂL', 'Lunch', @rBoBitTet, 0, 0, 65000),
      (@PlanId, DATEADD(DAY, 6, @Monday), 1, N'18/10 ÂL', 'Dinner', @rBibimbap, 0, 0, 38000);
    `);

    // Nạp Budget_Transactions (Lịch sử chi tiêu thực tế)
    await pool.request().query(`
      DELETE FROM Budget_Transactions WHERE UserId = 1;

      DECLARE @bhxId INT = (SELECT TOP 1 StoreId FROM Store_Locations WHERE StoreCode = 'BHX');
      DECLARE @choId INT = (SELECT TOP 1 StoreId FROM Store_Locations WHERE StoreCode = 'CHO');
      DECLARE @winId INT = (SELECT TOP 1 StoreId FROM Store_Locations WHERE StoreCode = 'WIN');

      INSERT INTO Budget_Transactions (UserId, TransactionDate, AmountVND, Category, StoreId, Notes)
      VALUES
      (1, CAST(DATEADD(DAY, -12, SYSUTCDATETIME()) AS DATETIME2), 185000, N'Đi chợ', @bhxId, N'Mua ức gà phi lê 1kg và trứng gà Ba Huân'),
      (1, CAST(DATEADD(DAY, -10, SYSUTCDATETIME()) AS DATETIME2), 95000, N'Đi chợ', @choId, N'Mua rau củ quả, đậu hũ non, nấm đùi gà'),
      (1, CAST(DATEADD(DAY, -7, SYSUTCDATETIME()) AS DATETIME2), 320000, N'Đi chợ', @winId, N'Mua thịt thăn bò Úc, dầu olive, yến mạch Quaker'),
      (1, CAST(DATEADD(DAY, -5, SYSUTCDATETIME()) AS DATETIME2), 145000, N'Đi chợ', @bhxId, N'Mua ức gà, sữa tươi không đường, gia vị'),
      (1, CAST(DATEADD(DAY, -3, SYSUTCDATETIME()) AS DATETIME2), 75000, N'Đi chợ', @choId, N'Mua rau cải ngọt, nấm đùi gà, hành gừng tỏi'),
      (1, CAST(DATEADD(DAY, -1, SYSUTCDATETIME()) AS DATETIME2), 220000, N'Đi chợ', @bhxId, N'Mua cá hồi phi lê, gạo lứt tím than');
    `);

    // Cập nhật User_Health_Profiles cho User 1: Ngân sách còn lại 820.000đ
    await pool.request().query(`
      UPDATE User_Health_Profiles
      SET WeeklyBudgetVND = 1100000,
          TargetCalories = 2200,
          TargetProteinG = 160,
          TargetCarbsG = 220,
          TargetFatG = 60
      WHERE UserId = 1;
    `);

    console.log('✓ NẠP HOÀN TẤT TOÀN BỘ PROCEDURES & DỮ LIỆU THẬT VÀO DATABASE SMARTMEALVN!');
    pool.close();
  } catch (err) {
    console.error('LỖI KHI NẠP DỮ LIỆU:', err);
    if (pool) pool.close();
  }
}

run();
