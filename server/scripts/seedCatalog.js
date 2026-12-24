const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env.local') });

const mongoose = require('mongoose');
const cloudinary = require('../config/cloudinary');
const Category = require('../models/Category');
const Product = require('../models/Product');
const ProductGroup = require('../models/ProductGroup');
const User = require('../models/User');

const categories = [
  { name: 'Electronics', description: 'Everyday technology and accessories.' },
  { name: 'Fashion', description: 'Clothing, footwear, and accessories.' },
  {
    name: 'Home & Living',
    description: 'Useful pieces for comfortable homes.',
  },
  { name: 'Beauty', description: 'Personal care and beauty essentials.' },
  { name: 'Sports', description: 'Training, outdoor, and fitness equipment.' },
  { name: 'Books', description: 'Learning, creativity, and entertainment.' },
  { name: 'Toys', description: 'Creative and educational play.' },
  { name: 'Grocery', description: 'Pantry and kitchen essentials.' },
];

const catalog = [
  [
    'Electronics',
    'AeroTune Wireless Headphones',
    'Soundcore',
    5999,
    7999,
    42,
    true,
    [
      ['Battery', '40 hours'],
      ['Connectivity', 'Bluetooth 5.3'],
      ['Noise control', 'Hybrid ANC'],
    ],
  ],
  [
    'Electronics',
    'PixelView 27-inch Monitor',
    'Acer',
    18999,
    22999,
    18,
    true,
    [
      ['Resolution', '2560 x 1440'],
      ['Refresh rate', '100 Hz'],
      ['Panel', 'IPS'],
    ],
  ],
  [
    'Electronics',
    'NovaBook 14 Laptop Stand',
    'Portronics',
    1499,
    1999,
    64,
    false,
    [
      ['Material', 'Aluminium alloy'],
      ['Adjustment', '6 positions'],
      ['Compatibility', '11-17 inch laptops'],
    ],
  ],
  [
    'Electronics',
    'PulseFit Smart Watch',
    'Noise',
    3499,
    4999,
    31,
    false,
    [
      ['Display', '1.85 inch'],
      ['Battery', 'Up to 7 days'],
      ['Water resistance', 'IP68'],
    ],
  ],
  [
    'Electronics',
    'VoltGuard 10000mAh Power Bank',
    'Ambrane',
    1299,
    1799,
    53,
    false,
    [
      ['Capacity', '10000 mAh'],
      ['Output', '22.5 W'],
      ['Ports', 'USB-C, USB-A'],
    ],
  ],
  [
    'Fashion',
    'Everyday Cotton Crew T-Shirt',
    'Roadster',
    699,
    999,
    120,
    true,
    [
      ['Fabric', '100% cotton'],
      ['Fit', 'Regular'],
      ['Care', 'Machine wash'],
    ],
  ],
  [
    'Fashion',
    'Classic Denim Straight Jeans',
    'Levis',
    2199,
    2999,
    46,
    false,
    [
      ['Fit', 'Straight'],
      ['Fabric', 'Cotton denim'],
      ['Closure', 'Button and zip'],
    ],
  ],
  [
    'Fashion',
    'TrailRun Lightweight Sneakers',
    'Campus',
    1799,
    2499,
    38,
    true,
    [
      ['Upper', 'Breathable mesh'],
      ['Sole', 'EVA'],
      ['Use', 'Running and walking'],
    ],
  ],
  [
    'Fashion',
    'Canvas Daypack 22L',
    'Skybags',
    1399,
    1999,
    57,
    false,
    [
      ['Capacity', '22 litres'],
      ['Material', 'Polyester canvas'],
      ['Compartments', '3'],
    ],
  ],
  [
    'Fashion',
    'Minimal Dial Analog Watch',
    'Titan',
    2799,
    3595,
    23,
    false,
    [
      ['Movement', 'Quartz'],
      ['Dial', '42 mm'],
      ['Strap', 'Stainless steel'],
    ],
  ],
  [
    'Home & Living',
    'CloudWeave Cotton Bedsheet Set',
    'Spaces',
    1899,
    2699,
    35,
    true,
    [
      ['Fabric', 'Cotton'],
      ['Bed size', 'Queen'],
      ['Pieces', '3'],
    ],
  ],
  [
    'Home & Living',
    'BrewMate French Press 600ml',
    'Borosil',
    899,
    1299,
    72,
    false,
    [
      ['Capacity', '600 ml'],
      ['Body', 'Borosilicate glass'],
      ['Filter', 'Stainless steel'],
    ],
  ],
  [
    'Home & Living',
    'WarmGlow Table Lamp',
    'Wipro',
    1199,
    1699,
    29,
    false,
    [
      ['Light', 'Warm white LED'],
      ['Power', '5 W'],
      ['Control', 'Touch dimmer'],
    ],
  ],
  [
    'Home & Living',
    'StackRight Storage Basket Set',
    'Cello',
    749,
    999,
    88,
    false,
    [
      ['Material', 'BPA-free plastic'],
      ['Pieces', '3'],
      ['Care', 'Wipe clean'],
    ],
  ],
  [
    'Home & Living',
    'CedarEdge Chopping Board',
    'Wonderchef',
    649,
    899,
    44,
    false,
    [
      ['Material', 'Acacia wood'],
      ['Length', '35 cm'],
      ['Care', 'Hand wash'],
    ],
  ],
  [
    'Beauty',
    'Daily Hydration Face Moisturizer',
    'Minimalist',
    349,
    399,
    90,
    true,
    [
      ['Volume', '50 ml'],
      ['Skin type', 'All skin types'],
      ['Formula', 'Fragrance free'],
    ],
  ],
  [
    'Beauty',
    'Botanical Repair Shampoo',
    'Mamaearth',
    399,
    499,
    61,
    false,
    [
      ['Volume', '250 ml'],
      ['Hair type', 'All hair types'],
      ['Formula', 'Silicone free'],
    ],
  ],
  [
    'Beauty',
    'Soft Matte Lip Colour',
    'Lakme',
    599,
    799,
    48,
    false,
    [
      ['Finish', 'Soft matte'],
      ['Wear', 'Long lasting'],
      ['Net weight', '3.5 g'],
    ],
  ],
  [
    'Beauty',
    'Mineral Sunscreen SPF 50',
    'Reequil',
    495,
    695,
    75,
    true,
    [
      ['Protection', 'SPF 50 PA++++'],
      ['Volume', '50 g'],
      ['Finish', 'Non-greasy'],
    ],
  ],
  [
    'Beauty',
    'Gentle Foaming Face Cleanser',
    'Cetaphil',
    399,
    499,
    66,
    false,
    [
      ['Volume', '125 ml'],
      ['Skin type', 'Sensitive'],
      ['Use', 'Daily cleanser'],
    ],
  ],
  [
    'Sports',
    'FlexCore Resistance Band Set',
    'Boldfit',
    799,
    1199,
    58,
    true,
    [
      ['Resistance', '5 levels'],
      ['Material', 'Natural latex'],
      ['Included', '5 bands and pouch'],
    ],
  ],
  [
    'Sports',
    'HydroTrail Steel Water Bottle',
    'Milton',
    699,
    999,
    81,
    false,
    [
      ['Capacity', '750 ml'],
      ['Material', 'Stainless steel'],
      ['Insulation', 'Double wall'],
    ],
  ],
  [
    'Sports',
    'CourtPro Badminton Racket',
    'Yonex',
    2499,
    3299,
    20,
    true,
    [
      ['Weight', '4U'],
      ['Frame', 'Graphite composite'],
      ['Balance', 'Even'],
    ],
  ],
  [
    'Sports',
    'StrideLite Yoga Mat',
    'Cultsport',
    999,
    1499,
    47,
    false,
    [
      ['Length', '183 cm'],
      ['Thickness', '6 mm'],
      ['Material', 'TPE'],
    ],
  ],
  [
    'Sports',
    'Summit Day Hiking Poles',
    'Quechua',
    1599,
    2199,
    15,
    false,
    [
      ['Material', 'Aluminium'],
      ['Length', 'Adjustable 65-135 cm'],
      ['Lock', 'External clamp'],
    ],
  ],
  [
    'Books',
    'The Art of Clear Thinking',
    'Penguin',
    399,
    599,
    84,
    true,
    [
      ['Format', 'Paperback'],
      ['Language', 'English'],
      ['Pages', '256'],
    ],
  ],
  [
    'Books',
    'Indian Home Cooking',
    'Rupa',
    549,
    799,
    39,
    false,
    [
      ['Format', 'Hardcover'],
      ['Language', 'English'],
      ['Pages', '320'],
    ],
  ],
  [
    'Books',
    'A Beginner Guide to Personal Finance',
    'HarperCollins',
    299,
    450,
    62,
    true,
    [
      ['Format', 'Paperback'],
      ['Language', 'English'],
      ['Pages', '208'],
    ],
  ],
  [
    'Books',
    'The Illustrated Space Atlas',
    'DK',
    899,
    1299,
    27,
    false,
    [
      ['Format', 'Hardcover'],
      ['Language', 'English'],
      ['Pages', '192'],
    ],
  ],
  [
    'Books',
    'Mindful Moments Journal',
    'Notion Press',
    349,
    499,
    95,
    false,
    [
      ['Format', 'Paperback'],
      ['Pages', '160'],
      ['Paper', 'Uncoated'],
    ],
  ],
  [
    'Toys',
    'Build and Learn Engineering Kit',
    'Smartivity',
    1499,
    1999,
    34,
    true,
    [
      ['Age', '8+ years'],
      ['Pieces', '45'],
      ['Material', 'FSC-certified wood'],
    ],
  ],
  [
    'Toys',
    'Junior Explorer Binoculars',
    'Hamleys',
    899,
    1299,
    26,
    false,
    [
      ['Age', '6+ years'],
      ['Magnification', '4x'],
      ['Included', 'Carry case'],
    ],
  ],
  [
    'Toys',
    'Wooden Shape Sorter',
    'Shumee',
    699,
    999,
    41,
    false,
    [
      ['Age', '18+ months'],
      ['Material', 'Solid wood'],
      ['Pieces', '12'],
    ],
  ],
  [
    'Toys',
    'Creative Clay Modelling Set',
    'Funskool',
    449,
    649,
    73,
    false,
    [
      ['Age', '5+ years'],
      ['Colours', '8'],
      ['Non-toxic', 'Yes'],
    ],
  ],
  [
    'Toys',
    'Remote Control Mini Rover',
    'Webby',
    1299,
    1799,
    19,
    true,
    [
      ['Age', '8+ years'],
      ['Control', '2.4 GHz'],
      ['Battery', 'Rechargeable'],
    ],
  ],
  [
    'Grocery',
    'Single Origin Filter Coffee',
    'Blue Tokai',
    499,
    650,
    37,
    true,
    [
      ['Weight', '250 g'],
      ['Roast', 'Medium'],
      ['Grind', 'Ground'],
    ],
  ],
  [
    'Grocery',
    'Cold Pressed Groundnut Oil',
    '24 Mantra',
    399,
    525,
    52,
    false,
    [
      ['Volume', '1 litre'],
      ['Process', 'Wood pressed'],
      ['Additives', 'None'],
    ],
  ],
  [
    'Grocery',
    'Organic Rolled Oats',
    'True Elements',
    249,
    349,
    68,
    false,
    [
      ['Weight', '1 kg'],
      ['Ingredients', 'Wholegrain oats'],
      ['Diet', 'Vegan'],
    ],
  ],
  [
    'Grocery',
    'Raw Forest Honey',
    'Dabur',
    299,
    399,
    45,
    true,
    [
      ['Weight', '500 g'],
      ['Ingredients', '100% honey'],
      ['Storage', 'Keep sealed'],
    ],
  ],
  [
    'Grocery',
    'Premium Basmati Rice',
    'India Gate',
    599,
    799,
    33,
    false,
    [
      ['Weight', '5 kg'],
      ['Grain', 'Long grain'],
      ['Aged', '12 months'],
    ],
  ],
];

const slugify = (value) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const normalizeTag = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

function isDuplicateKeyError(error) {
  return error && error.code === 11000;
}

async function getTaggedProductImages() {
  const configured = [
    process.env.CLOUDINARY_CLOUD_NAME,
    process.env.CLOUDINARY_API_KEY,
    process.env.CLOUDINARY_API_SECRET,
  ].every(Boolean);

  if (!configured) {
    console.warn(
      'Cloudinary is not configured; seeded product images will be empty until uploaded.',
    );
    return [];
  }

  const result = await cloudinary.api.resources({
    resource_type: 'image',
    type: 'upload',
    prefix: 'ecommerce/products/',
    max_results: 500,
    tags: true,
  });
  return result.resources || [];
}

function findMatchingImages(item, resources) {
  const categoryTag = normalizeTag(item[0]);
  const productTags = [item[1], item[2]].map(normalizeTag).filter(Boolean);

  return resources
    .filter((resource) => {
      const tags = (resource.tags || []).map(normalizeTag);
      return (
        tags.includes(categoryTag) ||
        productTags.some((tag) => tags.includes(tag))
      );
    })
    .slice(0, 3)
    .map((resource) => ({
      public_id: resource.public_id,
      url: resource.secure_url,
    }));
}

async function seedCatalog() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI must be configured before seeding.');
  }

  await mongoose.connect(process.env.MONGO_URI);
  const admin = await User.findOne({ role: 'admin' }).select('_id');
  if (!admin) {
    throw new Error(
      'Create or link an admin account before seeding the catalog.',
    );
  }

  for (const category of categories) {
    const slug = slugify(category.name);
    try {
      await Category.updateOne(
        { slug },
        { $setOnInsert: { ...category, slug } },
        { upsert: true },
      );
    } catch (error) {
      if (!isDuplicateKeyError(error) || !(await Category.exists({ slug })))
        throw error;
    }
  }

  const resources = await getTaggedProductImages();
  let insertedGroups = 0;
  let insertedListings = 0;

  for (const item of catalog) {
    const [
      category,
      name,
      brand,
      price,
      originalPrice,
      stock,
      isFeatured,
      specifications,
    ] = item;
    const seedKey = `catalog-${slugify(category)}-${slugify(name)}`;
    const images = findMatchingImages(item, resources);
    let group = await ProductGroup.findOne({ seedKey }).select('_id');
    if (!group) {
      group = await ProductGroup.findOne({ name, category }).select(
        '_id seedKey',
      );
      if (group) {
        if (!group.seedKey) {
          await ProductGroup.updateOne(
            { _id: group._id, seedKey: { $exists: false } },
            { $set: { seedKey } },
          );
        }
      } else {
        try {
          const groupUpsert = await ProductGroup.updateOne(
            { seedKey },
            {
              $setOnInsert: {
                seedKey,
                name,
                description: `${name} by ${brand}. A carefully selected ${category.toLowerCase()} essential with dependable everyday performance.`,
                category,
                brand,
                images,
                specifications: specifications.map(([specName, value]) => ({
                  name: specName,
                  value,
                })),
                isFeatured,
              },
            },
            { upsert: true, setDefaultsOnInsert: true },
          );
          if (groupUpsert.upsertedCount) insertedGroups += 1;
        } catch (error) {
          if (
            !isDuplicateKeyError(error) ||
            !(await ProductGroup.exists({ seedKey }))
          )
            throw error;
        }
        group = await ProductGroup.findOne({ seedKey }).select('_id');
      }
    }

    try {
      const listingUpsert = await Product.updateOne(
        { productGroup: group._id, seller: admin._id },
        {
          $setOnInsert: {
            productGroup: group._id,
            name,
            category,
            brand,
            price,
            originalPrice,
            stock,
            seller: admin._id,
            approvalStatus: 'approved',
          },
        },
        { upsert: true, setDefaultsOnInsert: true },
      );
      if (listingUpsert.upsertedCount) insertedListings += 1;
    } catch (error) {
      if (
        !isDuplicateKeyError(error) ||
        !(await Product.exists({ productGroup: group._id, seller: admin._id }))
      ) {
        throw error;
      }
    }
  }

  console.log(
    `Catalog seed complete: ${insertedGroups} new product groups, ${insertedListings} new seller listings; ${catalog.length} catalog entries checked.`,
  );
}

seedCatalog()
  .catch((error) => {
    console.error('Catalog seed failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
