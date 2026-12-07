-- =========================================================================================
-- HỆ THỐNG SMARTMEAL-VN - HỆ CƠ SỞ DỮ LIỆU MICROSOFT SQL SERVER 2019
-- TUÂN THỦ NGHIÊM NGẶT QUY TẮC KIẾN TRÚC & TOÀN VẸN DỮ LIỆU ĐỒ ÁN TỐT NGHIỆP
-- =========================================================================================

USE SmartMealVN;
GO

-- 1. BẢNG NGƯỜI DÙNG & XÁC THỰC (MODULE 1: AUTH & USER PROFILE)
CREATE TABLE Users (
    UserId INT IDENTITY(1,1) PRIMARY KEY,
    Email NVARCHAR(150) NOT NULL UNIQUE,
    PasswordHash NVARCHAR(255) NOT NULL,
    FullName NVARCHAR(100) NOT NULL,
    PhoneNumber VARCHAR(15) NULL,
    AvatarUrl NVARCHAR(MAX) NULL,
    Role NVARCHAR(20) NOT NULL DEFAULT 'User' CHECK (Role IN ('User', 'Admin')),
    Status NVARCHAR(20) NOT NULL DEFAULT 'Active' CHECK (Status IN ('Active', 'Locked', 'Suspended')),
    IsDeleted BIT NOT NULL DEFAULT 0,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE TABLE User_Health_Profiles (
    ProfileId INT IDENTITY(1,1) PRIMARY KEY,
    UserId INT NOT NULL,
    Gender NVARCHAR(10) NOT NULL CHECK (Gender IN (N'Nam', N'Nữ')),
    Age INT NOT NULL CHECK (Age BETWEEN 10 AND 100),
    HeightCm DECIMAL(5,2) NOT NULL CHECK (HeightCm > 50 AND HeightCm < 250),
    WeightKg DECIMAL(5,2) NOT NULL CHECK (WeightKg > 20 AND WeightKg < 300),
    ActivityLevel NVARCHAR(20) NOT NULL CHECK (ActivityLevel IN ('Low', 'Moderate', 'Active', 'Athlete')),
    Goal NVARCHAR(30) NOT NULL CHECK (Goal IN ('Bulking', 'Cutting', 'EatClean', 'Maintenance')),
    TargetCalories INT NOT NULL CHECK (TargetCalories > 500),
    TargetProteinG INT NOT NULL CHECK (TargetProteinG >= 0),
    TargetCarbsG INT NOT NULL CHECK (TargetCarbsG >= 0),
    TargetFatG INT NOT NULL CHECK (TargetFatG >= 0),
    WeeklyBudgetVND DECIMAL(18,2) NOT NULL DEFAULT 600000 CHECK (WeeklyBudgetVND >= 0),
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_HealthProfile_User FOREIGN KEY (UserId) REFERENCES Users(UserId)
);

CREATE TABLE Allergens (
    AllergenId INT IDENTITY(1,1) PRIMARY KEY,
    AllergenCode VARCHAR(50) NOT NULL UNIQUE,
    AllergenName NVARCHAR(100) NOT NULL,
    Description NVARCHAR(255) NULL,
    IsActive BIT NOT NULL DEFAULT 1
);

CREATE TABLE User_Allergies (
    UserAllergyId INT IDENTITY(1,1) PRIMARY KEY,
    UserId INT NOT NULL,
    AllergenId INT NOT NULL,
    SeverityLevel NVARCHAR(20) NOT NULL DEFAULT 'High' CHECK (SeverityLevel IN ('Mild', 'Moderate', 'Severe', 'High')),
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_UserAllergies_User FOREIGN KEY (UserId) REFERENCES Users(UserId),
    CONSTRAINT FK_UserAllergies_Allergen FOREIGN KEY (AllergenId) REFERENCES Allergens(AllergenId),
    CONSTRAINT UQ_User_Allergen UNIQUE (UserId, AllergenId)
);

CREATE TABLE User_Dietary_Rules (
    RuleId INT IDENTITY(1,1) PRIMARY KEY,
    UserId INT NOT NULL,
    AutoLunarVegetarian BIT NOT NULL DEFAULT 1,
    VegetarianSchedule NVARCHAR(30) NOT NULL DEFAULT 'NhiTrai' CHECK (VegetarianSchedule IN ('None', 'NhiTrai', 'TuTrai', 'Monday', 'FullTime')),
    GymVegetarianType NVARCHAR(30) NOT NULL DEFAULT 'OvoLacto' CHECK (GymVegetarianType IN ('Vegan', 'OvoLacto')),
    DislikedIngredients NVARCHAR(MAX) NULL, -- Danh sách chuỗi JSON hoặc mảng ngăn cách phẩy
    UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_DietaryRules_User FOREIGN KEY (UserId) REFERENCES Users(UserId)
);

-- 2. BẢNG MÓN ĂN & NGUYÊN LIỆU (MODULE 2: RECIPE & INGREDIENT ENGINE)
CREATE TABLE Ingredients (
    IngredientId INT IDENTITY(1,1) PRIMARY KEY,
    IngredientCode VARCHAR(50) NOT NULL UNIQUE,
    IngredientName NVARCHAR(150) NOT NULL,
    Category NVARCHAR(50) NOT NULL CHECK (Category IN (N'Thịt cá', N'Trứng sữa', N'Rau củ', N'Đồ khô & Tinh bột', N'Gia vị', N'Đồ chay')),
    DefaultUnit NVARCHAR(20) NOT NULL, -- g, kg, quả, bìa, ml
    CaloriesPer100g INT NOT NULL DEFAULT 0,
    ProteinPer100g DECIMAL(5,2) NOT NULL DEFAULT 0,
    CarbsPer100g DECIMAL(5,2) NOT NULL DEFAULT 0,
    FatPer100g DECIMAL(5,2) NOT NULL DEFAULT 0,
    AveragePriceVND DECIMAL(18,2) NOT NULL DEFAULT 0 CHECK (AveragePriceVND >= 0),
    IsVegetarian BIT NOT NULL DEFAULT 0,
    AllergenId INT NULL, -- Gắn nhãn nếu bản thân nguyên liệu là chất dị ứng
    IsDeleted BIT NOT NULL DEFAULT 0,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Ingredients_Allergen FOREIGN KEY (AllergenId) REFERENCES Allergens(AllergenId)
);

CREATE TABLE Recipes (
    RecipeId INT IDENTITY(1,1) PRIMARY KEY,
    RecipeCode VARCHAR(50) NOT NULL UNIQUE,
    RecipeName NVARCHAR(200) NOT NULL,
    Description NVARCHAR(MAX) NULL,
    MealType NVARCHAR(20) NOT NULL CHECK (MealType IN ('Breakfast', 'Lunch', 'Dinner', 'Snack')),
    TotalCalories INT NOT NULL CHECK (TotalCalories >= 0),
    TotalProteinG DECIMAL(5,2) NOT NULL CHECK (TotalProteinG >= 0),
    TotalCarbsG DECIMAL(5,2) NOT NULL CHECK (TotalCarbsG >= 0),
    TotalFatG DECIMAL(5,2) NOT NULL CHECK (TotalFatG >= 0),
    EstimatedCostVND DECIMAL(18,2) NOT NULL CHECK (EstimatedCostVND >= 0),
    CookingTimeMinutes INT NOT NULL DEFAULT 15,
    Difficulty NVARCHAR(20) NOT NULL DEFAULT 'Easy' CHECK (Difficulty IN ('Easy', 'Medium', 'Hard')),
    Cuisine NVARCHAR(50) NOT NULL DEFAULT 'Vietnam', -- 'Vietnam', 'Japan', 'Korea', 'Mediterranean', 'Western', 'Thai', 'Mexico'
    IsVegetarian BIT NOT NULL DEFAULT 0,
    IsGymFriendly BIT NOT NULL DEFAULT 0,
    CookingInstructions NVARCHAR(MAX) NOT NULL,
    IsActive BIT NOT NULL DEFAULT 1,
    IsDeleted BIT NOT NULL DEFAULT 0,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE TABLE Recipe_Ingredients (
    RecipeIngredientId INT IDENTITY(1,1) PRIMARY KEY,
    RecipeId INT NOT NULL,
    IngredientId INT NOT NULL,
    Amount DECIMAL(8,2) NOT NULL CHECK (Amount > 0),
    Unit NVARCHAR(20) NOT NULL,
    Notes NVARCHAR(200) NULL,
    CONSTRAINT FK_RecipeIng_Recipe FOREIGN KEY (RecipeId) REFERENCES Recipes(RecipeId),
    CONSTRAINT FK_RecipeIng_Ingredient FOREIGN KEY (IngredientId) REFERENCES Ingredients(IngredientId)
);

-- 3. BẢNG LỊCH THỰC ĐƠN TUẦN (MODULE 3: SMART MEAL PLANNER)
CREATE TABLE Weekly_Meal_Plans (
    PlanId INT IDENTITY(1,1) PRIMARY KEY,
    UserId INT NOT NULL,
    WeekStartDate DATE NOT NULL,
    WeekEndDate DATE NOT NULL,
    TotalEstimatedCostVND DECIMAL(18,2) NOT NULL DEFAULT 0,
    Status NVARCHAR(20) NOT NULL DEFAULT 'Draft' CHECK (Status IN ('Draft', 'Confirmed', 'Completed', 'Archived')),
    GeneratedByAI BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_MealPlans_User FOREIGN KEY (UserId) REFERENCES Users(UserId),
    CONSTRAINT UQ_User_PlanWeek UNIQUE (UserId, WeekStartDate)
);

CREATE TABLE Meal_Plan_Items (
    PlanItemId INT IDENTITY(1,1) PRIMARY KEY,
    PlanId INT NOT NULL,
    MealDate DATE NOT NULL,
    DayOfWeek INT NOT NULL CHECK (DayOfWeek BETWEEN 1 AND 7), -- 1: CN, 2: T2...
    LunarDateStr NVARCHAR(50) NOT NULL, -- VD: '15/10 ÂL'
    MealSession NVARCHAR(20) NOT NULL CHECK (MealSession IN ('Breakfast', 'Lunch', 'Dinner', 'Snack')),
    RecipeId INT NOT NULL,
    IsVegetarian BIT NOT NULL DEFAULT 0,
    IsCookedAndEaten BIT NOT NULL DEFAULT 0,
    CookedAt DATETIME2 NULL,
    IsMealPrepCombined BIT NOT NULL DEFAULT 0,
    EstimatedCostVND DECIMAL(18,2) NOT NULL DEFAULT 0,
    CONSTRAINT FK_PlanItems_Plan FOREIGN KEY (PlanId) REFERENCES Weekly_Meal_Plans(PlanId),
    CONSTRAINT FK_PlanItems_Recipe FOREIGN KEY (RecipeId) REFERENCES Recipes(RecipeId)
);

-- 4. BẢNG TỦ LẠNH ẢO (MODULE 5: VIRTUAL PANTRY)
CREATE TABLE Virtual_Pantry_Items (
    PantryItemId INT IDENTITY(1,1) PRIMARY KEY,
    UserId INT NOT NULL,
    IngredientId INT NOT NULL,
    Compartment NVARCHAR(20) NOT NULL CHECK (Compartment IN ('CoolChiller', 'Freezer', 'DryPantry')),
    CurrentQuantity DECIMAL(8,2) NOT NULL CHECK (CurrentQuantity >= 0),
    InitialQuantity DECIMAL(8,2) NOT NULL CHECK (InitialQuantity > 0),
    Unit NVARCHAR(20) NOT NULL,
    PurchaseDate DATE NOT NULL DEFAULT CAST(SYSUTCDATETIME() AS DATE),
    ExpiryDate DATE NOT NULL,
    IsFinished BIT NOT NULL DEFAULT 0,
    FinishedAt DATETIME2 NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Pantry_User FOREIGN KEY (UserId) REFERENCES Users(UserId),
    CONSTRAINT FK_Pantry_Ingredient FOREIGN KEY (IngredientId) REFERENCES Ingredients(IngredientId)
);

-- 5. BẢNG GIÁ ĐỊA ĐIỂM BÁN & SO SÁNH (MODULE 4: SMART GROCERY & STORES)
CREATE TABLE Store_Locations (
    StoreId INT IDENTITY(1,1) PRIMARY KEY,
    StoreCode VARCHAR(50) NOT NULL UNIQUE,
    StoreName NVARCHAR(150) NOT NULL,
    StoreType NVARCHAR(30) NOT NULL CHECK (StoreType IN ('Supermarket', 'LocalMarket', 'ConvenienceStore')),
    Address NVARCHAR(255) NULL,
    IsActive BIT NOT NULL DEFAULT 1
);

CREATE TABLE Store_Prices (
    PriceId INT IDENTITY(1,1) PRIMARY KEY,
    StoreId INT NOT NULL,
    IngredientId INT NOT NULL,
    PriceVND DECIMAL(18,2) NOT NULL CHECK (PriceVND >= 0),
    Unit NVARCHAR(20) NOT NULL,
    LastUpdated DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Prices_Store FOREIGN KEY (StoreId) REFERENCES Store_Locations(StoreId),
    CONSTRAINT FK_Prices_Ingredient FOREIGN KEY (IngredientId) REFERENCES Ingredients(IngredientId),
    CONSTRAINT UQ_Store_Ingredient UNIQUE (StoreId, IngredientId)
);

-- 6. BẢNG CHI TIÊU & HÓA ĐƠN (MODULE 6: BUDGET & EXPENSE)
CREATE TABLE Budget_Transactions (
    TransactionId INT IDENTITY(1,1) PRIMARY KEY,
    UserId INT NOT NULL,
    TransactionDate DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    AmountVND DECIMAL(18,2) NOT NULL CHECK (AmountVND > 0),
    Category NVARCHAR(50) NOT NULL DEFAULT N'Đi chợ',
    StoreId INT NULL,
    ReceiptImageUrl NVARCHAR(500) NULL,
    OcrDetectedDetails NVARCHAR(MAX) NULL,
    Notes NVARCHAR(255) NULL,
    IsDeleted BIT NOT NULL DEFAULT 0,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Budget_User FOREIGN KEY (UserId) REFERENCES Users(UserId),
    CONSTRAINT FK_Budget_Store FOREIGN KEY (StoreId) REFERENCES Store_Locations(StoreId)
);

-- 7. BẢNG AUDIT LOG (MODULE 7: ADMINISTRATION & AUDITING)
CREATE TABLE Audit_Logs (
    LogId BIGINT IDENTITY(1,1) PRIMARY KEY,
    UserId INT NULL,
    Action NVARCHAR(50) NOT NULL,
    EntityName NVARCHAR(50) NOT NULL,
    EntityId VARCHAR(50) NULL,
    OldValues NVARCHAR(MAX) NULL,
    NewValues NVARCHAR(MAX) NULL,
    IpAddress VARCHAR(45) NULL,
    LoggedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

-- Chỉ mục tối ưu hóa truy vấn tìm kiếm, sắp xếp và bộ lọc
CREATE NONCLUSTERED INDEX IX_Ingredients_Search ON Ingredients (Category, IsVegetarian, IsDeleted) INCLUDE (IngredientName, AveragePriceVND);
CREATE NONCLUSTERED INDEX IX_AuditLogs_FilterSort
    ON Audit_Logs (LoggedAt DESC, LogId DESC)
    INCLUDE (UserId, Action, EntityName, EntityId, IpAddress);
CREATE NONCLUSTERED INDEX IX_AuditLogs_EntityActionDate
    ON Audit_Logs (EntityName, Action, LoggedAt DESC, LogId DESC)
    INCLUDE (UserId, EntityId, IpAddress);

-- Chỉ mục tối ưu hóa tìm kiếm và sắp xếp các phân hệ khác
CREATE NONCLUSTERED INDEX IX_Recipes_Search ON Recipes (MealType, IsVegetarian, IsDeleted) INCLUDE (RecipeName, TotalCalories, TotalProteinG, EstimatedCostVND);
CREATE NONCLUSTERED INDEX IX_Pantry_Expiry ON Virtual_Pantry_Items (UserId, Compartment, IsFinished, ExpiryDate);
CREATE NONCLUSTERED INDEX IX_MealPlanItems_Date ON Meal_Plan_Items (PlanId, MealDate, MealSession);
CREATE NONCLUSTERED INDEX IX_StorePrices_Lookup ON Store_Prices (IngredientId, StoreId) INCLUDE (PriceVND);
