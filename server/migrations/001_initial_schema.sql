SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @lockResult int;
EXEC @lockResult = sys.sp_getapplock
  @Resource = N'ShopNovaSchemaMigrations',
  @LockMode = N'Exclusive',
  @LockOwner = N'Transaction',
  @LockTimeout = 30000;

IF @lockResult < 0
  THROW 50001, 'Could not acquire the ShopNova schema migration lock.', 1;

IF OBJECT_ID(N'dbo.SchemaMigrations', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.SchemaMigrations (
    Version int NOT NULL CONSTRAINT PK_SchemaMigrations PRIMARY KEY,
    AppliedAt datetime2(3) NOT NULL CONSTRAINT DF_SchemaMigrations_AppliedAt DEFAULT SYSUTCDATETIME()
  );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.SchemaMigrations WHERE Version = 1)
BEGIN
  IF OBJECT_ID(N'dbo.Users', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.Users (
      UserId varchar(24) NOT NULL CONSTRAINT PK_Users PRIMARY KEY,
      Name nvarchar(80) NOT NULL,
      Email nvarchar(320) NOT NULL,
      ClerkUserId nvarchar(255) NULL,
      PasswordHash nvarchar(255) NULL,
      Role varchar(20) NOT NULL CONSTRAINT DF_Users_Role DEFAULT 'user',
      AdminRequestStatus varchar(20) NOT NULL CONSTRAINT DF_Users_AdminRequestStatus DEFAULT 'none',
      AdminRequestedAt datetime2(3) NULL,
      AdminReviewedAt datetime2(3) NULL,
      AvatarPublicId nvarchar(512) NULL,
      AvatarUrl nvarchar(2048) NULL,
      Phone nvarchar(32) NULL,
      IsSeller bit NOT NULL CONSTRAINT DF_Users_IsSeller DEFAULT 0,
      SellerInfoJson nvarchar(max) NULL,
      WishlistProductIdsJson nvarchar(max) NOT NULL CONSTRAINT DF_Users_WishlistProductIds DEFAULT N'[]',
      CreatedAt datetime2(3) NOT NULL,
      UpdatedAt datetime2(3) NOT NULL,
      CONSTRAINT UQ_Users_Email UNIQUE (Email),
      CONSTRAINT CK_Users_Role CHECK (Role IN ('user', 'admin', 'sales_admin', 'seller')),
      CONSTRAINT CK_Users_AdminRequestStatus CHECK (AdminRequestStatus IN ('none', 'pending', 'approved', 'rejected')),
      CONSTRAINT CK_Users_SellerInfoJson CHECK (SellerInfoJson IS NULL OR ISJSON(SellerInfoJson) = 1),
      CONSTRAINT CK_Users_WishlistProductIdsJson CHECK (ISJSON(WishlistProductIdsJson) = 1)
    );
    CREATE UNIQUE INDEX UX_Users_ClerkUserId ON dbo.Users (ClerkUserId) WHERE ClerkUserId IS NOT NULL;
  END;

  IF OBJECT_ID(N'dbo.Categories', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.Categories (
      CategoryId varchar(24) NOT NULL CONSTRAINT PK_Categories PRIMARY KEY,
      Name nvarchar(120) NOT NULL,
      Slug nvarchar(160) NOT NULL,
      Description nvarchar(1000) NOT NULL CONSTRAINT DF_Categories_Description DEFAULT N'',
      BannerPublicId nvarchar(512) NULL,
      BannerUrl nvarchar(2048) NULL,
      IsActive bit NOT NULL CONSTRAINT DF_Categories_IsActive DEFAULT 1,
      SortOrder int NOT NULL CONSTRAINT DF_Categories_SortOrder DEFAULT 0,
      CreatedAt datetime2(3) NOT NULL,
      UpdatedAt datetime2(3) NOT NULL,
      CONSTRAINT UQ_Categories_Name UNIQUE (Name),
      CONSTRAINT UQ_Categories_Slug UNIQUE (Slug)
    );
  END;

  IF OBJECT_ID(N'dbo.ProductGroups', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.ProductGroups (
      ProductGroupId varchar(24) NOT NULL CONSTRAINT PK_ProductGroups PRIMARY KEY,
      SeedKey nvarchar(160) NULL,
      Name nvarchar(200) NOT NULL,
      Description nvarchar(max) NOT NULL,
      Category nvarchar(120) NOT NULL,
      Brand nvarchar(120) NULL,
      ImagesJson nvarchar(max) NOT NULL CONSTRAINT DF_ProductGroups_Images DEFAULT N'[]',
      VideosJson nvarchar(max) NOT NULL CONSTRAINT DF_ProductGroups_Videos DEFAULT N'[]',
      SpecificationsJson nvarchar(max) NOT NULL CONSTRAINT DF_ProductGroups_Specifications DEFAULT N'[]',
      TagsJson nvarchar(max) NOT NULL CONSTRAINT DF_ProductGroups_Tags DEFAULT N'[]',
      IsFeatured bit NOT NULL CONSTRAINT DF_ProductGroups_IsFeatured DEFAULT 0,
      SellerCount int NOT NULL CONSTRAINT DF_ProductGroups_SellerCount DEFAULT 0,
      LowestPrice decimal(19, 4) NOT NULL CONSTRAINT DF_ProductGroups_LowestPrice DEFAULT 0,
      HighestPrice decimal(19, 4) NOT NULL CONSTRAINT DF_ProductGroups_HighestPrice DEFAULT 0,
      AvgRating decimal(5, 2) NOT NULL CONSTRAINT DF_ProductGroups_AvgRating DEFAULT 0,
      TotalReviews int NOT NULL CONSTRAINT DF_ProductGroups_TotalReviews DEFAULT 0,
      CreatedAt datetime2(3) NOT NULL,
      UpdatedAt datetime2(3) NOT NULL,
      CONSTRAINT CK_ProductGroups_ImagesJson CHECK (ISJSON(ImagesJson) = 1),
      CONSTRAINT CK_ProductGroups_VideosJson CHECK (ISJSON(VideosJson) = 1),
      CONSTRAINT CK_ProductGroups_SpecificationsJson CHECK (ISJSON(SpecificationsJson) = 1),
      CONSTRAINT CK_ProductGroups_TagsJson CHECK (ISJSON(TagsJson) = 1),
      CONSTRAINT UQ_ProductGroups_SeedKey UNIQUE (SeedKey)
    );
  END;

  IF OBJECT_ID(N'dbo.Products', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.Products (
      ProductId varchar(24) NOT NULL CONSTRAINT PK_Products PRIMARY KEY,
      ProductGroupId varchar(24) NOT NULL,
      Name nvarchar(200) NOT NULL,
      Category nvarchar(120) NOT NULL,
      Brand nvarchar(120) NULL,
      Price decimal(19, 4) NOT NULL,
      OriginalPrice decimal(19, 4) NULL,
      Stock int NOT NULL CONSTRAINT DF_Products_Stock DEFAULT 0,
      SellerId varchar(24) NOT NULL,
      ApprovalStatus varchar(20) NOT NULL CONSTRAINT DF_Products_ApprovalStatus DEFAULT 'approved',
      RejectionReason nvarchar(1000) NULL,
      CommissionAmount decimal(19, 4) NOT NULL CONSTRAINT DF_Products_CommissionAmount DEFAULT 0,
      Ratings decimal(5, 2) NOT NULL CONSTRAINT DF_Products_Ratings DEFAULT 0,
      NumReviews int NOT NULL CONSTRAINT DF_Products_NumReviews DEFAULT 0,
      CreatedAt datetime2(3) NOT NULL,
      UpdatedAt datetime2(3) NOT NULL,
      CONSTRAINT FK_Products_ProductGroups FOREIGN KEY (ProductGroupId) REFERENCES dbo.ProductGroups(ProductGroupId),
      CONSTRAINT FK_Products_Sellers FOREIGN KEY (SellerId) REFERENCES dbo.Users(UserId),
      CONSTRAINT UQ_Products_ProductGroup_Seller UNIQUE (ProductGroupId, SellerId),
      CONSTRAINT CK_Products_ApprovalStatus CHECK (ApprovalStatus IN ('pending', 'approved', 'rejected')),
      CONSTRAINT CK_Products_Price CHECK (Price >= 0),
      CONSTRAINT CK_Products_Stock CHECK (Stock >= 0)
    );
    CREATE INDEX IX_Products_ApprovalStatus ON dbo.Products (ApprovalStatus);
    CREATE INDEX IX_Products_SellerId ON dbo.Products (SellerId);
  END;

  IF OBJECT_ID(N'dbo.ProductReviews', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.ProductReviews (
      ReviewId varchar(24) NOT NULL CONSTRAINT PK_ProductReviews PRIMARY KEY,
      ProductId varchar(24) NOT NULL,
      UserId varchar(24) NOT NULL,
      Name nvarchar(80) NOT NULL,
      Rating tinyint NOT NULL,
      Comment nvarchar(2000) NOT NULL,
      CreatedAt datetime2(3) NOT NULL,
      CONSTRAINT FK_ProductReviews_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(ProductId),
      CONSTRAINT FK_ProductReviews_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId),
      CONSTRAINT CK_ProductReviews_Rating CHECK (Rating BETWEEN 1 AND 5)
    );
  END;

  IF OBJECT_ID(N'dbo.Carts', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.Carts (
      CartId varchar(24) NOT NULL CONSTRAINT PK_Carts PRIMARY KEY,
      UserId varchar(24) NOT NULL,
      CreatedAt datetime2(3) NOT NULL,
      UpdatedAt datetime2(3) NOT NULL,
      CONSTRAINT FK_Carts_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId),
      CONSTRAINT UQ_Carts_UserId UNIQUE (UserId)
    );
  END;

  IF OBJECT_ID(N'dbo.CartItems', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.CartItems (
      CartItemId varchar(24) NOT NULL CONSTRAINT PK_CartItems PRIMARY KEY,
      CartId varchar(24) NOT NULL,
      ProductId varchar(24) NOT NULL,
      Quantity int NOT NULL,
      CONSTRAINT FK_CartItems_Carts FOREIGN KEY (CartId) REFERENCES dbo.Carts(CartId),
      CONSTRAINT FK_CartItems_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(ProductId),
      CONSTRAINT UQ_CartItems_Cart_Product UNIQUE (CartId, ProductId),
      CONSTRAINT CK_CartItems_Quantity CHECK (Quantity > 0)
    );
  END;

  IF OBJECT_ID(N'dbo.Wishlists', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.Wishlists (
      WishlistId varchar(24) NOT NULL CONSTRAINT PK_Wishlists PRIMARY KEY,
      UserId varchar(24) NOT NULL,
      CreatedAt datetime2(3) NOT NULL,
      UpdatedAt datetime2(3) NOT NULL,
      CONSTRAINT FK_Wishlists_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId),
      CONSTRAINT UQ_Wishlists_UserId UNIQUE (UserId)
    );
  END;

  IF OBJECT_ID(N'dbo.WishlistItems', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.WishlistItems (
      WishlistItemId int IDENTITY(1,1) NOT NULL CONSTRAINT PK_WishlistItems PRIMARY KEY,
      WishlistId varchar(24) NOT NULL,
      ProductId varchar(24) NOT NULL,
      AddedAt datetime2(3) NOT NULL CONSTRAINT DF_WishlistItems_AddedAt DEFAULT SYSUTCDATETIME(),
      CONSTRAINT FK_WishlistItems_Wishlists FOREIGN KEY (WishlistId) REFERENCES dbo.Wishlists(WishlistId),
      CONSTRAINT FK_WishlistItems_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(ProductId),
      CONSTRAINT UQ_WishlistItems_Wishlist_Product UNIQUE (WishlistId, ProductId)
    );
  END;

  IF OBJECT_ID(N'dbo.Addresses', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.Addresses (
      AddressId varchar(24) NOT NULL CONSTRAINT PK_Addresses PRIMARY KEY,
      UserId varchar(24) NOT NULL,
      Label nvarchar(40) NOT NULL,
      RecipientName nvarchar(80) NOT NULL,
      Street nvarchar(160) NOT NULL,
      City nvarchar(80) NOT NULL,
      State nvarchar(80) NOT NULL,
      Zip nvarchar(16) NOT NULL,
      Country nvarchar(80) NOT NULL,
      Phone nvarchar(20) NOT NULL,
      IsDefault bit NOT NULL CONSTRAINT DF_Addresses_IsDefault DEFAULT 0,
      CreatedAt datetime2(3) NOT NULL,
      UpdatedAt datetime2(3) NOT NULL,
      CONSTRAINT FK_Addresses_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId)
    );
    CREATE INDEX IX_Addresses_UserId_IsDefault ON dbo.Addresses (UserId, IsDefault DESC);
  END;

  IF OBJECT_ID(N'dbo.Coupons', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.Coupons (
      CouponId varchar(24) NOT NULL CONSTRAINT PK_Coupons PRIMARY KEY,
      Code nvarchar(80) NOT NULL,
      Description nvarchar(200) NOT NULL CONSTRAINT DF_Coupons_Description DEFAULT N'',
      DiscountType varchar(20) NOT NULL,
      DiscountValue decimal(19, 4) NOT NULL,
      MinimumOrderAmount decimal(19, 4) NOT NULL CONSTRAINT DF_Coupons_Minimum DEFAULT 0,
      MaxDiscountAmount decimal(19, 4) NULL,
      UsageLimit int NULL,
      UsedCount int NOT NULL CONSTRAINT DF_Coupons_Used DEFAULT 0,
      ReservedCount int NOT NULL CONSTRAINT DF_Coupons_Reserved DEFAULT 0,
      StartsAt datetime2(3) NOT NULL,
      EndsAt datetime2(3) NULL,
      IsActive bit NOT NULL CONSTRAINT DF_Coupons_IsActive DEFAULT 1,
      CreatedAt datetime2(3) NOT NULL,
      UpdatedAt datetime2(3) NOT NULL,
      CONSTRAINT UQ_Coupons_Code UNIQUE (Code),
      CONSTRAINT CK_Coupons_DiscountType CHECK (DiscountType IN ('percentage', 'fixed')),
      CONSTRAINT CK_Coupons_DiscountValue CHECK (DiscountValue >= 0),
      CONSTRAINT CK_Coupons_Percentage CHECK (DiscountType <> 'percentage' OR DiscountValue <= 100),
      CONSTRAINT CK_Coupons_Counts CHECK (UsedCount >= 0 AND ReservedCount >= 0)
    );
  END;

  IF OBJECT_ID(N'dbo.Orders', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.Orders (
      OrderId varchar(24) NOT NULL CONSTRAINT PK_Orders PRIMARY KEY,
      UserId varchar(24) NOT NULL,
      RecipientName nvarchar(120) NULL,
      Street nvarchar(200) NOT NULL,
      City nvarchar(100) NOT NULL,
      State nvarchar(100) NOT NULL,
      Zip nvarchar(20) NOT NULL,
      Country nvarchar(100) NOT NULL,
      Phone nvarchar(32) NOT NULL,
      PaymentId nvarchar(255) NULL,
      PaymentStatus varchar(30) NOT NULL,
      PaymentMethod varchar(30) NOT NULL,
      GatewayOrderId nvarchar(255) NULL,
      CouponCode nvarchar(80) NULL,
      DiscountAmount decimal(19, 4) NOT NULL CONSTRAINT DF_Orders_Discount DEFAULT 0,
      ReservationExpiresAt datetime2(3) NULL,
      PaidAt datetime2(3) NULL,
      ItemsPrice decimal(19, 4) NOT NULL,
      TaxPrice decimal(19, 4) NOT NULL,
      ShippingPrice decimal(19, 4) NOT NULL,
      TotalPrice decimal(19, 4) NOT NULL,
      OrderStatus varchar(20) NOT NULL CONSTRAINT DF_Orders_OrderStatus DEFAULT 'Pending',
      IsPaid bit NOT NULL CONSTRAINT DF_Orders_IsPaid DEFAULT 0,
      DeliveredAt datetime2(3) NULL,
      CreatedAt datetime2(3) NOT NULL,
      UpdatedAt datetime2(3) NOT NULL,
      CONSTRAINT FK_Orders_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId),
      CONSTRAINT CK_Orders_Status CHECK (OrderStatus IN ('Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'))
    );
    CREATE UNIQUE INDEX UX_Orders_GatewayOrderId ON dbo.Orders (GatewayOrderId) WHERE GatewayOrderId IS NOT NULL;
    CREATE INDEX IX_Orders_UserId_CreatedAt ON dbo.Orders (UserId, CreatedAt DESC);
    CREATE INDEX IX_Orders_OrderStatus ON dbo.Orders (OrderStatus);
  END;

  IF OBJECT_ID(N'dbo.OrderItems', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.OrderItems (
      OrderItemId int IDENTITY(1,1) NOT NULL CONSTRAINT PK_OrderItems PRIMARY KEY,
      OrderId varchar(24) NOT NULL,
      ProductId varchar(24) NOT NULL,
      SellerId varchar(24) NULL,
      ProductName nvarchar(200) NOT NULL,
      Quantity int NOT NULL,
      UnitPrice decimal(19, 4) NOT NULL,
      ImageUrl nvarchar(2048) NOT NULL CONSTRAINT DF_OrderItems_ImageUrl DEFAULT N'',
      CONSTRAINT FK_OrderItems_Orders FOREIGN KEY (OrderId) REFERENCES dbo.Orders(OrderId),
      CONSTRAINT FK_OrderItems_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(ProductId),
      CONSTRAINT FK_OrderItems_Sellers FOREIGN KEY (SellerId) REFERENCES dbo.Users(UserId),
      CONSTRAINT CK_OrderItems_Quantity CHECK (Quantity > 0),
      CONSTRAINT CK_OrderItems_UnitPrice CHECK (UnitPrice >= 0)
    );
    CREATE INDEX IX_OrderItems_OrderId ON dbo.OrderItems (OrderId);
  END;

  IF OBJECT_ID(N'dbo.Notifications', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.Notifications (
      NotificationId varchar(24) NOT NULL CONSTRAINT PK_Notifications PRIMARY KEY,
      UserId varchar(24) NOT NULL,
      ProductId varchar(24) NOT NULL,
      Email nvarchar(320) NOT NULL,
      Notified bit NOT NULL CONSTRAINT DF_Notifications_Notified DEFAULT 0,
      NotifiedAt datetime2(3) NULL,
      CreatedAt datetime2(3) NOT NULL,
      UpdatedAt datetime2(3) NOT NULL,
      CONSTRAINT FK_Notifications_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId),
      CONSTRAINT FK_Notifications_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(ProductId),
      CONSTRAINT UQ_Notifications_User_Product UNIQUE (UserId, ProductId)
    );
  END;

  INSERT INTO dbo.SchemaMigrations (Version) VALUES (1);
END;

COMMIT TRANSACTION;
