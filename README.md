# ShopNova - Premium Full-Stack E-Commerce

A modern, high-performance MERN stack e-commerce platform built with React, Redux Toolkit, Tailwind CSS, Express, and MongoDB. It includes local email/password authentication, Razorpay payments, Cloudinary image hosting, and an admin dashboard.

Cloudinary is fully integrated for product image upload, optimization, and delivery.

## Key Features
- Modern UI and responsive layout built with Tailwind CSS.
- MongoDB-backed email/password authentication with owner, sales-admin, seller, and customer roles.
- Product management with Cloudinary image upload and optimization.
- Persistent cart and wishlist data stored in MongoDB.
- Secure checkout flow with Razorpay.
- Admin dashboard for analytics, order management, and user controls.
- Fast page loading with React lazy loading and Suspense.
- Security protections with Helmet, CORS, and API validation.

### Cloudinary Implementation Highlights
- Cloud-based image storage for product images, user avatars, and media files.
- Automatic compression, resizing, and format conversion for better performance.
- Cloudinary uploads for owner, sales-admin, and seller product forms.
- Secure delivery through Cloudinary's global CDN.
- Responsive image URLs for different screen sizes and devices.
- Error handling and fallback behavior included in the upload flow.

---

## Tech Stack
- Frontend: React (Vite), Redux Toolkit, React Router, Tailwind CSS, Axios, React Hot Toast.
- Backend: Node.js, Express, and MongoDB (Mongoose).
- Third-party services: Razorpay for payments and Cloudinary for images.

---

## Cloudinary Integration

This project uses Cloudinary for scalable image storage and optimization. All product images, user avatars, and uploaded files are served through Cloudinary for better performance and simpler management.

### Where Cloudinary is Used

| Feature | Implementation | File |
|---------|----------------|------|
| Product Images | Admin and seller product photo uploads | [uploadController.js](server/controllers/uploadController.js) |
| User Avatars | Profile picture upload support | [userController.js](server/controllers/userController.js) |
| Admin Dashboard | Image management and optimization | [AdminProductForm.jsx](client/src/pages/admin/AdminProductForm.jsx) |
| Seller Products | Seller product image uploads | [SellerProductForm.jsx](client/src/pages/SellerProductForm.jsx) |
| Frontend Upload | Upload interface with preview | [FileUpload.jsx](client/src/components/common/FileUpload.jsx) |
| Image Deletion | Reference-checked cleanup after media is replaced or records are deleted | [cloudinaryMedia.js](server/utils/cloudinaryMedia.js) |

### What Cloudinary Provides
- Enterprise-grade cloud-based image and video management platform
- Automatic image optimization (resizing, compression, format conversion)
- Global CDN for fast image delivery across all regions
- Secure storage with access control and API authentication
- Free tier: 25 GB storage (more than enough for small-medium projects)

### Setup Cloudinary

1. Create a free account at [cloudinary.com](https://cloudinary.com/users/register/free).
2. Copy the following values from your Cloudinary dashboard:
   - Cloud Name
   - API Key
   - API Secret

3. Add them to your server environment file:
```env
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

### Integration Points

Backend configuration is handled in [server/config/cloudinary.js](server/config/cloudinary.js):
```javascript
const cloudinary = require('cloudinary').v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

module.exports = cloudinary;
```

Image upload endpoints:
- `POST /api/upload` uploads product images through [server/controllers/uploadController.js](server/controllers/uploadController.js)
- `POST /api/upload/multiple` uploads multiple product images
- `GET /api/upload/assets` lists existing images in the `ecommerce/products` Cloudinary folder for owner, sales-admin, and seller product image pickers
- Supports `image/jpeg`, `image/png`, `image/webp`

Product images can be uploaded or selected from the existing `ecommerce/products` Cloudinary folder in [client/src/components/common/FileUpload.jsx](client/src/components/common/FileUpload.jsx). The backend uses the Cloudinary API credentials to list assets; credentials are never sent to the browser. The public homepage and shop page show image previews before login when MongoDB has no complete product listings; previews are not purchasable until product details and prices are entered.

### Import products from Cloudinary

The Cloudinary `ecommerce/products/` folder stores images; product records are imported into MongoDB only when each image has Cloudinary custom context. Add `name`, `category`, `description`, `price`, and integer `stock` to every product image. Optional fields are `brand`, `originalPrice`, `isFeatured` (`true` or `false`), `productKey` (same value for every image of one product), and `specifications` (a JSON array of `{ "name": "...", "value": "..." }`). If `productKey` is omitted, each image is treated as a separate product.

After manually promoting the configured owner account to the `admin` role, run `npm run seed:cloudinary` from `server/`. The importer validates all Cloudinary metadata before writing, groups images by `productKey`, and updates MongoDB product groups and owner listings idempotently. It does not invent prices or descriptions for images with missing metadata.

### Usage Examples

Upload a product image from the frontend:
```javascript
const formData = new FormData();
formData.append('image', imageFile);

const response = await api.post('/upload', formData, {
  headers: { 'Content-Type': 'multipart/form-data' }
});

const imageUrl = response.data.url; // Cloudinary URL
```

Product, category, and avatar media is removed from Cloudinary only after its MongoDB reference is replaced or deleted and no other record still uses the public ID. Temporary upload files are cleaned up after each upload attempt.

### Best Practices
- Use dynamic URLs for responsive images.
- Enable image compression to reduce bandwidth.
- Set expiration on temporary uploads where needed.
- Keep the API Secret in the server-side environment file only.
- Monitor Cloudinary usage in the dashboard.

---

## Local Development Setup

Use Node.js 20.9.0 or later.

### 1. Clone and Install Dependencies
Clone the repository and install packages for both client and server:
```bash
# Install Server Dependencies
cd server
npm install

# Install Client Dependencies
cd ../client
npm install
```

### 2. Configure Environment Variables
Copy `server/.env.example` to `server/.env` and set MongoDB, JWT, Cloudinary, and (if using online payments) Razorpay values. Set SMTP values to enable password reset, email-code sign-in, and email MFA. Set `GOOGLE_CLIENT_ID` on the server and the matching public `VITE_GOOGLE_CLIENT_ID` in `client/.env` to enable Google sign-in. Copy `client/.env.example` to `client/.env` and set the Vite API URL. Keep `JWT_SECRET`, MongoDB credentials, SMTP credentials, Google client secrets (if any), and all service API secrets in the server environment only.

Generate a unique 64-byte hex value for `JWT_SECRET` with `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"` and put it in `server/.env`; never commit the generated secret. Keep it stable across API restarts. The server loads `.env` and `.env.local` from both the server directory and repository root.

Set `MASTER_ADMIN_EMAIL` to the email address reserved for the store owner. Registration does not grant administrator permissions; a trusted operator must promote the owner account after verifying it.

### 3. Run the Development Servers
Open two terminals to run the application:

```bash
# Terminal 1: Backend
cd server
npm run dev

# Terminal 2: Frontend
cd client
npm run dev
```

Browse the application at `http://localhost:5173`. Users can register as customers or request sales-admin access. New accounts are stored in MongoDB with bcrypt-hashed passwords and receive a JWT bearer session. Sales-admin requests require owner approval. Sales admins can manage orders, products, inventory, catalog, and customer records, but cannot change roles, approve sellers, or access owner-only controls. Seller accounts remain a separate marketplace role.

MongoDB transactions are used for inventory and order/payment updates. Use MongoDB Atlas or a local replica set; a standalone MongoDB instance does not support these transactions.

### Database Seeding and Checks

Cloudinary stores product images; MongoDB stores the product records. To import the real catalog, add the required custom context to the Cloudinary images and run `npm run seed:cloudinary` as described above. The configured owner account must already have been manually promoted to `admin`.

The legacy `npm run seed` command creates a separate demo catalog with hardcoded sample metadata and prices; it does not fetch product details from Cloudinary. Use it only when you explicitly want demo products:

```bash
cd server
npm run seed
```

The demo seed is additive and idempotent: it creates 40 products across 8 categories, does not remove customer data, and does not overwrite existing catalog/listing fields. It uses matching tagged assets from `ecommerce/products` if configured; otherwise products remain without images until an admin or seller uploads/selects images.

#### Starter Catalog Contents

Each seeded product includes a description, brand, selling and original prices, stock quantity, product specifications, and featured status. The script creates these products:

| Category | Seeded products |
|---|---|
| Electronics | AeroTune Wireless Headphones; PixelView 27-inch Monitor; NovaBook 14 Laptop Stand; PulseFit Smart Watch; VoltGuard 10000mAh Power Bank |
| Fashion | Everyday Cotton Crew T-Shirt; Classic Denim Straight Jeans; TrailRun Lightweight Sneakers; Canvas Daypack 22L; Minimal Dial Analog Watch |
| Home & Living | CloudWeave Cotton Bedsheet Set; BrewMate French Press 600ml; WarmGlow Table Lamp; StackRight Storage Basket Set; CedarEdge Chopping Board |
| Beauty | Daily Hydration Face Moisturizer; Botanical Repair Shampoo; Soft Matte Lip Colour; Mineral Sunscreen SPF 50; Gentle Foaming Face Cleanser |
| Sports | FlexCore Resistance Band Set; HydroTrail Steel Water Bottle; CourtPro Badminton Racket; StrideLite Yoga Mat; Summit Day Hiking Poles |
| Books | The Art of Clear Thinking; Indian Home Cooking; A Beginner Guide to Personal Finance; The Illustrated Space Atlas; Mindful Moments Journal |
| Toys | Build and Learn Engineering Kit; Junior Explorer Binoculars; Wooden Shape Sorter; Creative Clay Modelling Set; Remote Control Mini Rover |
| Grocery | Single Origin Filter Coffee; Cold Pressed Groundnut Oil; Organic Rolled Oats; Raw Forest Honey; Premium Basmati Rice |

Run backend tests and build the client with:

```bash
npm --prefix server test
npm --prefix client run build
```

### API Overview

All API routes are under `/api`. The backend verifies JWT bearer sessions against MongoDB user records; protected customer and admin operations use server-side roles.

| Area | Routes |
|---|---|
| Products | `GET /products`, `GET /products/categories`, `GET /products/:id`, `POST /products/:id/reviews` |
| Recommendations | `GET /products/:id/recommendations` |
| Product comparison | Select up to four products from the catalog and compare their catalog details and specifications at `/compare` |
| Product questions | `GET /questions/:productGroupId`, `POST /questions/:productGroupId`, `POST /questions/:productGroupId/:questionId/answers` |
| Cart and wishlist | `/cart`, `/wishlist` |
| Addresses and coupons | `/addresses`, `POST /coupons/validate` |
| Orders and returns | `POST /orders` (Cash on Delivery), `GET /orders/me`, `GET /orders/:id`, `POST /orders/:id/returns` |
| Razorpay | `POST /orders/razorpay`, `POST /orders/razorpay/verify`, `POST /orders/razorpay/cancel` |
| Authentication | `POST /auth/password/forgot`, `POST /auth/password/reset`, `POST /auth/email-otp/start`, `POST /auth/email-otp/verify`, `POST /auth/google` |
| Email MFA | `POST /auth/mfa/email/settings/start`, `POST /auth/mfa/email/settings/verify`, `POST /auth/mfa/email/verify` |
| Admin catalog and returns | `/admin/catalog/categories`, `/admin/catalog/coupons`, `/admin/returns` |
| Admin operations | `/admin/stats`, `/admin/products`, `/admin/orders`, `/admin/users`, `/admin/inventory`, `/admin/sales` |
| Media | `POST /upload`, `POST /upload/multiple`, `POST /upload/video`, `POST /upload/avatar`, `GET /upload/assets` |

Catalog and sales operations require an owner or sales-admin role. Seller approvals, staff role changes, notifications, commissions, and Cloudinary deletion are owner-only. Media deletion refuses to remove assets still referenced by a product, category, or account. Product and coupon values used in orders are recalculated and validated by the server.

Return requests are accepted within seven days of delivery and require admin approval. Approving a captured Razorpay order initiates a full refund; refunds not confirmed as processed remain in `RefundProcessing` for manual gateway reconciliation. COD refunds are completed manually by an admin and recorded in the return request.

### Authentication notes

Existing MongoDB bcrypt password hashes can be used to sign in. Password reset links are single-use and expire after 30 minutes. Email sign-in/MFA codes expire after 10 minutes and allow at most five guesses. Users can enable email MFA from Account Settings; it applies to password and Google sign-ins. Google sign-in requires a verified Google email and matching OAuth client IDs in the server and client environments.

---

## Deployment Instructions

### Deploy the frontend to Vercel
1. Import the repository in Vercel and set **Root Directory** to `client`.
2. Use `npm run build` as the build command and `dist` as the output directory. `client/vercel.json` provides SPA routing for product, account, and admin URLs.
3. Configure these Vercel environment variables:
   - `VITE_API_URL`: your Render API URL followed by `/api` (for example, `https://your-api.onrender.com/api`). This value is embedded during the frontend build, so redeploy Vercel after setting or changing it; do not leave it as `/api` when the frontend and API are hosted separately.

### Deploy the API to Render
1. Create a Render Blueprint from the repository root using `render.yaml`, or create a web service with **Root Directory** set to `server`, build command `npm install`, and start command `npm start`. The manifest configures the service root directory and leaves the port to Render.
2. Set the environment values in Render (the blueprint marks secrets as unsynced): `MONGO_URI`, `JWT_SECRET`, `MASTER_ADMIN_EMAIL`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `CLIENT_URL`.
3. Set `CLIENT_URL` to the exact Vercel origin (no trailing slash). Multiple allowed origins can be comma-separated. Use a MongoDB Atlas replica set because order and payment updates use transactions.
4. Keep `JWT_SECRET`, Razorpay secret, and Cloudinary API secret only in Render; never add them to Vercel `VITE_` variables.
5. Start with Razorpay test keys, verify checkout and order tracking end-to-end, then switch to live keys when the Razorpay account is activated. Cloudinary product uploads are already integrated; enter its credentials in Render to enable them in production.
6. The public image gallery reads uploads from the `ecommerce/products/` Cloudinary folder through the Render API. For purchasable products with working category, price, and search filters, add the required product context to those images and run `npm run seed:cloudinary` from the server directory after the MongoDB owner account is configured.

The repo is prepared for this deployment, but the live services still need to be created and their account-specific environment variables set in your Vercel, Render, MongoDB Atlas, Cloudinary, and Razorpay dashboards.

---

## Security Implementations
- Passwords are hashed with bcrypt; the API signs and verifies JWT bearer sessions using a server-only secret.
- The REST API is protected against XSS and sniffing with Helmet.
- Request origins are validated with CORS.
- Non-logged-in users are blocked from cart and wishlist endpoints.
