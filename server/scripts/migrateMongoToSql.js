const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const { closeSqlPool, getSqlPool, sql } = require('../config/sqlServer');

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env.local') });

const User = require('../models/User');
const Category = require('../models/Category');
const ProductGroup = require('../models/ProductGroup');
const Product = require('../models/Product');
const Cart = require('../models/Cart');
const Wishlist = require('../models/Wishlist');
const Address = require('../models/Address');
const Coupon = require('../models/Coupon');
const Order = require('../models/Order');
const Notification = require('../models/Notification');

const MIGRATION_KEY = 'mongo_to_sql_v1';

function idOf(value, fieldName) {
  const valueId =
    value && typeof value === 'object' && value._id ? value._id : value;
  if (!valueId)
    throw new Error(`Missing required MongoDB reference: ${fieldName}`);
  return String(valueId);
}

function requiredDate(value, fieldName) {
  const date = value instanceof Date ? value : new Date(value);
  if (!value || Number.isNaN(date.getTime())) {
    throw new Error(`Missing or invalid MongoDB timestamp: ${fieldName}`);
  }
  return date;
}

function jsonValue(value, fallback) {
  return JSON.stringify(
    value === undefined || value === null ? fallback : value,
  );
}

async function insertBatch(transaction, table, columns, rows) {
  if (rows.length === 0) return;
  const batchSize = Math.max(
    1,
    Math.min(100, Math.floor(2000 / columns.length)),
  );

  for (let offset = 0; offset < rows.length; offset += batchSize) {
    const batch = rows.slice(offset, offset + batchSize);
    const request = new sql.Request(transaction);
    const valuesSql = batch.map((row, rowIndex) => {
      const placeholders = columns.map((column, columnIndex) => {
        const parameter = `p${rowIndex}_${columnIndex}`;
        const value = row[column] === undefined ? null : row[column];
        request.input(parameter, value);
        return `@${parameter}`;
      });
      return `(${placeholders.join(', ')})`;
    });

    await request.query(
      `INSERT INTO dbo.${table} (${columns.join(', ')}) VALUES ${valuesSql.join(', ')}`,
    );
  }
}

async function assertEmptyTarget(transaction) {
  const tables = [
    'Users',
    'Categories',
    'ProductGroups',
    'Products',
    'ProductReviews',
    'Carts',
    'CartItems',
    'Wishlists',
    'WishlistItems',
    'Addresses',
    'Coupons',
    'Orders',
    'OrderItems',
    'Notifications',
  ];

  for (const table of tables) {
    const result = await new sql.Request(transaction).query(
      `SELECT TOP (1) 1 AS HasRows FROM dbo.${table}`,
    );
    if (result.recordset.length > 0) {
      throw new Error(
        `SQL Server table dbo.${table} is not empty. Refusing to mix or overwrite data.`,
      );
    }
  }
}

async function loadDocuments(Model) {
  const documents = await Model.find({}).exec();
  return documents.map((document) => document.toObject({ depopulate: true }));
}

async function migrateMongoToSql() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI must be configured as the source database.');
  }

  await mongoose.connect(process.env.MONGO_URI);
  const pool = await getSqlPool();
  const sourceDatabase = mongoose.connection.name || 'unknown';
  const source = {
    users: await loadDocuments(User),
    categories: await loadDocuments(Category),
    productGroups: await loadDocuments(ProductGroup),
    products: await loadDocuments(Product),
    carts: await loadDocuments(Cart),
    wishlists: await loadDocuments(Wishlist),
    addresses: await loadDocuments(Address),
    coupons: await loadDocuments(Coupon),
    orders: await loadDocuments(Order),
    notifications: await loadDocuments(Notification),
  };
  const transaction = new sql.Transaction(pool);
  await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

  try {
    await new sql.Request(transaction).query(`
      DECLARE @lockResult int;
      EXEC @lockResult = sys.sp_getapplock
        @Resource = N'ShopNovaMongoToSqlDataMigration',
        @LockMode = N'Exclusive',
        @LockOwner = N'Transaction',
        @LockTimeout = 30000;
      IF @lockResult < 0
        THROW 50002, 'Could not acquire the ShopNova data migration lock.', 1;
    `);

    const previousRun = await new sql.Request(transaction)
      .input('migrationKey', sql.VarChar(100), MIGRATION_KEY)
      .query(
        'SELECT MigrationKey FROM dbo.DataMigrationRuns WHERE MigrationKey = @migrationKey',
      );
    if (previousRun.recordset.length > 0) {
      await transaction.commit();
      console.log(
        'MongoDB data migration was already completed; no data was changed.',
      );
      return;
    }

    await assertEmptyTarget(transaction);

    const insertGroups = [];
    const add = (table, columns, rows) =>
      insertGroups.push({ table, columns, rows });

    add(
      'Users',
      [
        'UserId',
        'Name',
        'Email',
        'ClerkUserId',
        'PasswordHash',
        'Role',
        'AdminRequestStatus',
        'AdminRequestedAt',
        'AdminReviewedAt',
        'AvatarPublicId',
        'AvatarUrl',
        'Phone',
        'IsSeller',
        'SellerInfoJson',
        'WishlistProductIdsJson',
        'CreatedAt',
        'UpdatedAt',
      ],
      source.users.map((user) => ({
        UserId: idOf(user._id, 'users._id'),
        Name: user.name,
        Email: user.email,
        ClerkUserId: user.clerkUserId || null,
        PasswordHash: user.password || null,
        Role: user.role,
        AdminRequestStatus: user.adminRequestStatus,
        AdminRequestedAt: user.adminRequestedAt || null,
        AdminReviewedAt: user.adminReviewedAt || null,
        AvatarPublicId: user.avatar?.public_id || null,
        AvatarUrl: user.avatar?.url || null,
        Phone: user.phone || null,
        IsSeller: Boolean(user.isSeller),
        SellerInfoJson: user.sellerInfo
          ? jsonValue(user.sellerInfo, null)
          : null,
        WishlistProductIdsJson: jsonValue(
          (user.wishlist || []).map((productId) =>
            idOf(productId, 'users.wishlist'),
          ),
          [],
        ),
        CreatedAt: requiredDate(user.createdAt, 'users.createdAt'),
        UpdatedAt: requiredDate(user.updatedAt, 'users.updatedAt'),
      })),
    );

    add(
      'Categories',
      [
        'CategoryId',
        'Name',
        'Slug',
        'Description',
        'BannerPublicId',
        'BannerUrl',
        'IsActive',
        'SortOrder',
        'CreatedAt',
        'UpdatedAt',
      ],
      source.categories.map((category) => ({
        CategoryId: idOf(category._id, 'categories._id'),
        Name: category.name,
        Slug: category.slug,
        Description: category.description || '',
        BannerPublicId: category.banner?.public_id || null,
        BannerUrl: category.banner?.url || null,
        IsActive: Boolean(category.isActive),
        SortOrder: category.sortOrder || 0,
        CreatedAt: requiredDate(category.createdAt, 'categories.createdAt'),
        UpdatedAt: requiredDate(category.updatedAt, 'categories.updatedAt'),
      })),
    );

    add(
      'ProductGroups',
      [
        'ProductGroupId',
        'SeedKey',
        'Name',
        'Description',
        'Category',
        'Brand',
        'ImagesJson',
        'VideosJson',
        'SpecificationsJson',
        'TagsJson',
        'IsFeatured',
        'SellerCount',
        'LowestPrice',
        'HighestPrice',
        'AvgRating',
        'TotalReviews',
        'CreatedAt',
        'UpdatedAt',
      ],
      source.productGroups.map((group) => ({
        ProductGroupId: idOf(group._id, 'productGroups._id'),
        SeedKey: group.seedKey || null,
        Name: group.name,
        Description: group.description,
        Category: group.category,
        Brand: group.brand || null,
        ImagesJson: jsonValue(group.images, []),
        VideosJson: jsonValue(group.videos, []),
        SpecificationsJson: jsonValue(group.specifications, []),
        TagsJson: jsonValue(group.tags, []),
        IsFeatured: Boolean(group.isFeatured),
        SellerCount: group.sellerCount || 0,
        LowestPrice: group.lowestPrice || 0,
        HighestPrice: group.highestPrice || 0,
        AvgRating: group.avgRating || 0,
        TotalReviews: group.totalReviews || 0,
        CreatedAt: requiredDate(group.createdAt, 'productGroups.createdAt'),
        UpdatedAt: requiredDate(group.updatedAt, 'productGroups.updatedAt'),
      })),
    );

    add(
      'Products',
      [
        'ProductId',
        'ProductGroupId',
        'Name',
        'Category',
        'Brand',
        'Price',
        'OriginalPrice',
        'Stock',
        'SellerId',
        'ApprovalStatus',
        'RejectionReason',
        'CommissionAmount',
        'Ratings',
        'NumReviews',
        'CreatedAt',
        'UpdatedAt',
      ],
      source.products.map((product) => ({
        ProductId: idOf(product._id, 'products._id'),
        ProductGroupId: idOf(product.productGroup, 'products.productGroup'),
        Name: product.name,
        Category: product.category,
        Brand: product.brand || null,
        Price: product.price,
        OriginalPrice: product.originalPrice ?? null,
        Stock: product.stock,
        SellerId: idOf(product.seller, 'products.seller'),
        ApprovalStatus: product.approvalStatus,
        RejectionReason: product.rejectionReason || null,
        CommissionAmount: product.commissionAmount || 0,
        Ratings: product.ratings || 0,
        NumReviews: product.numReviews || 0,
        CreatedAt: requiredDate(product.createdAt, 'products.createdAt'),
        UpdatedAt: requiredDate(product.updatedAt, 'products.updatedAt'),
      })),
    );

    const reviewRows = source.products.flatMap((product) =>
      (product.reviews || []).map((review) => ({
        ReviewId: idOf(review._id, 'products.reviews._id'),
        ProductId: idOf(product._id, 'products._id'),
        UserId: idOf(review.user, 'products.reviews.user'),
        Name: review.name,
        Rating: review.rating,
        Comment: review.comment,
        CreatedAt: requiredDate(review.createdAt, 'products.reviews.createdAt'),
      })),
    );
    add(
      'ProductReviews',
      [
        'ReviewId',
        'ProductId',
        'UserId',
        'Name',
        'Rating',
        'Comment',
        'CreatedAt',
      ],
      reviewRows,
    );

    add(
      'Carts',
      ['CartId', 'UserId', 'CreatedAt', 'UpdatedAt'],
      source.carts.map((cart) => ({
        CartId: idOf(cart._id, 'carts._id'),
        UserId: idOf(cart.user, 'carts.user'),
        CreatedAt: requiredDate(cart.createdAt, 'carts.createdAt'),
        UpdatedAt: requiredDate(cart.updatedAt, 'carts.updatedAt'),
      })),
    );

    const cartItemRows = source.carts.flatMap((cart) =>
      (cart.items || []).map((item) => ({
        CartItemId: idOf(item._id, 'carts.items._id'),
        CartId: idOf(cart._id, 'carts._id'),
        ProductId: idOf(item.product, 'carts.items.product'),
        Quantity: item.quantity,
      })),
    );
    add(
      'CartItems',
      ['CartItemId', 'CartId', 'ProductId', 'Quantity'],
      cartItemRows,
    );

    add(
      'Wishlists',
      ['WishlistId', 'UserId', 'CreatedAt', 'UpdatedAt'],
      source.wishlists.map((wishlist) => ({
        WishlistId: idOf(wishlist._id, 'wishlists._id'),
        UserId: idOf(wishlist.user, 'wishlists.user'),
        CreatedAt: requiredDate(wishlist.createdAt, 'wishlists.createdAt'),
        UpdatedAt: requiredDate(wishlist.updatedAt, 'wishlists.updatedAt'),
      })),
    );

    const wishlistItemRows = source.wishlists.flatMap((wishlist) =>
      (wishlist.products || []).map((productId) => ({
        WishlistId: idOf(wishlist._id, 'wishlists._id'),
        ProductId: idOf(productId, 'wishlists.products'),
      })),
    );
    add('WishlistItems', ['WishlistId', 'ProductId'], wishlistItemRows);

    add(
      'Addresses',
      [
        'AddressId',
        'UserId',
        'Label',
        'RecipientName',
        'Street',
        'City',
        'State',
        'Zip',
        'Country',
        'Phone',
        'IsDefault',
        'CreatedAt',
        'UpdatedAt',
      ],
      source.addresses.map((address) => ({
        AddressId: idOf(address._id, 'addresses._id'),
        UserId: idOf(address.user, 'addresses.user'),
        Label: address.label,
        RecipientName: address.recipientName,
        Street: address.street,
        City: address.city,
        State: address.state,
        Zip: address.zip,
        Country: address.country,
        Phone: address.phone,
        IsDefault: Boolean(address.isDefault),
        CreatedAt: requiredDate(address.createdAt, 'addresses.createdAt'),
        UpdatedAt: requiredDate(address.updatedAt, 'addresses.updatedAt'),
      })),
    );

    add(
      'Coupons',
      [
        'CouponId',
        'Code',
        'Description',
        'DiscountType',
        'DiscountValue',
        'MinimumOrderAmount',
        'MaxDiscountAmount',
        'UsageLimit',
        'UsedCount',
        'ReservedCount',
        'StartsAt',
        'EndsAt',
        'IsActive',
        'CreatedAt',
        'UpdatedAt',
      ],
      source.coupons.map((coupon) => ({
        CouponId: idOf(coupon._id, 'coupons._id'),
        Code: coupon.code,
        Description: coupon.description || '',
        DiscountType: coupon.discountType,
        DiscountValue: coupon.discountValue,
        MinimumOrderAmount: coupon.minimumOrderAmount || 0,
        MaxDiscountAmount: coupon.maxDiscountAmount ?? null,
        UsageLimit: coupon.usageLimit ?? null,
        UsedCount: coupon.usedCount || 0,
        ReservedCount: coupon.reservedCount || 0,
        StartsAt: requiredDate(coupon.startsAt, 'coupons.startsAt'),
        EndsAt: coupon.endsAt || null,
        IsActive: Boolean(coupon.isActive),
        CreatedAt: requiredDate(coupon.createdAt, 'coupons.createdAt'),
        UpdatedAt: requiredDate(coupon.updatedAt, 'coupons.updatedAt'),
      })),
    );

    add(
      'Orders',
      [
        'OrderId',
        'UserId',
        'RecipientName',
        'Street',
        'City',
        'State',
        'Zip',
        'Country',
        'Phone',
        'PaymentId',
        'PaymentStatus',
        'PaymentMethod',
        'GatewayOrderId',
        'CouponCode',
        'DiscountAmount',
        'ReservationExpiresAt',
        'PaidAt',
        'ItemsPrice',
        'TaxPrice',
        'ShippingPrice',
        'TotalPrice',
        'OrderStatus',
        'IsPaid',
        'DeliveredAt',
        'CreatedAt',
        'UpdatedAt',
      ],
      source.orders.map((order) => ({
        OrderId: idOf(order._id, 'orders._id'),
        UserId: idOf(order.user, 'orders.user'),
        RecipientName: order.shippingAddress?.recipientName || null,
        Street: order.shippingAddress?.street,
        City: order.shippingAddress?.city,
        State: order.shippingAddress?.state,
        Zip: order.shippingAddress?.zip,
        Country: order.shippingAddress?.country,
        Phone: order.shippingAddress?.phone,
        PaymentId: order.paymentInfo?.id || null,
        PaymentStatus: order.paymentInfo?.status,
        PaymentMethod: order.paymentInfo?.method,
        GatewayOrderId: order.gatewayOrderId || null,
        CouponCode: order.couponCode || null,
        DiscountAmount: order.discountAmount || 0,
        ReservationExpiresAt: order.reservationExpiresAt || null,
        PaidAt: order.paidAt || null,
        ItemsPrice: order.itemsPrice,
        TaxPrice: order.taxPrice,
        ShippingPrice: order.shippingPrice,
        TotalPrice: order.totalPrice,
        OrderStatus: order.orderStatus,
        IsPaid: Boolean(order.isPaid),
        DeliveredAt: order.deliveredAt || null,
        CreatedAt: requiredDate(order.createdAt, 'orders.createdAt'),
        UpdatedAt: requiredDate(order.updatedAt, 'orders.updatedAt'),
      })),
    );

    const orderItemRows = source.orders.flatMap((order) =>
      (order.orderItems || []).map((item) => ({
        OrderId: idOf(order._id, 'orders._id'),
        ProductId: idOf(item.product, 'orders.orderItems.product'),
        SellerId: item.seller
          ? idOf(item.seller, 'orders.orderItems.seller')
          : null,
        ProductName: item.name,
        Quantity: item.quantity,
        UnitPrice: item.price,
        ImageUrl: item.image || '',
      })),
    );
    add(
      'OrderItems',
      [
        'OrderId',
        'ProductId',
        'SellerId',
        'ProductName',
        'Quantity',
        'UnitPrice',
        'ImageUrl',
      ],
      orderItemRows,
    );

    add(
      'Notifications',
      [
        'NotificationId',
        'UserId',
        'ProductId',
        'Email',
        'Notified',
        'NotifiedAt',
        'CreatedAt',
        'UpdatedAt',
      ],
      source.notifications.map((notification) => ({
        NotificationId: idOf(notification._id, 'notifications._id'),
        UserId: idOf(notification.user, 'notifications.user'),
        ProductId: idOf(notification.product, 'notifications.product'),
        Email: notification.email,
        Notified: Boolean(notification.notified),
        NotifiedAt: notification.notifiedAt || null,
        CreatedAt: requiredDate(
          notification.createdAt,
          'notifications.createdAt',
        ),
        UpdatedAt: requiredDate(
          notification.updatedAt,
          'notifications.updatedAt',
        ),
      })),
    );

    const counts = {};
    for (const group of insertGroups) {
      await insertBatch(transaction, group.table, group.columns, group.rows);
      counts[group.table] = group.rows.length;
    }

    const countsJson = JSON.stringify(counts);
    const request = new sql.Request(transaction);
    request.input('migrationKey', sql.VarChar(100), MIGRATION_KEY);
    request.input('sourceDatabase', sql.NVarChar(300), sourceDatabase);
    request.input('countsJson', sql.NVarChar(sql.MAX), countsJson);
    await request.query(`
      INSERT INTO dbo.DataMigrationRuns (MigrationKey, SourceDatabase, CountsJson)
      VALUES (@migrationKey, @sourceDatabase, @countsJson)
    `);

    await transaction.commit();
    console.log(
      `Migrated MongoDB data from "${sourceDatabase}" to SQL Server: ${countsJson}`,
    );
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

migrateMongoToSql()
  .catch((error) => {
    console.error(`MongoDB to SQL Server migration failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeSqlPool();
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
