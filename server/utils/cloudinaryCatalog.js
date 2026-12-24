const REQUIRED_CONTEXT_FIELDS = [
  'name',
  'category',
  'description',
  'price',
  'stock',
];

function requiredText(context, field, publicId) {
  const value = typeof context[field] === 'string' ? context[field].trim() : '';
  if (!value) {
    throw new Error(
      `Cloudinary asset "${publicId}" is missing context field "${field}".`,
    );
  }
  return value;
}

function optionalNumber(
  context,
  field,
  publicId,
  { integer = false, required = false } = {},
) {
  const value = context[field];
  if (value === undefined || value === null || value === '') {
    if (required) {
      throw new Error(
        `Cloudinary asset "${publicId}" is missing context field "${field}".`,
      );
    }
    return undefined;
  }
  const number = Number(value);
  if (
    !Number.isFinite(number) ||
    number < 0 ||
    (integer && !Number.isInteger(number))
  ) {
    const format = integer ? 'a non-negative integer' : 'a non-negative number';
    throw new Error(
      `Cloudinary asset "${publicId}" context "${field}" must be ${format}.`,
    );
  }
  return number;
}

function parseBoolean(value, field, publicId) {
  if (value === undefined || value === null || value === '') return false;
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  throw new Error(
    `Cloudinary asset "${publicId}" context "${field}" must be true or false.`,
  );
}

function parseSpecifications(value, publicId) {
  if (value === undefined || value === null || value === '') return [];

  let specifications;
  try {
    specifications = JSON.parse(value);
  } catch {
    throw new Error(
      `Cloudinary asset "${publicId}" context "specifications" must be a JSON array.`,
    );
  }

  if (!Array.isArray(specifications)) {
    throw new Error(
      `Cloudinary asset "${publicId}" context "specifications" must be a JSON array.`,
    );
  }

  return specifications.map((specification, index) => {
    const name =
      typeof specification?.name === 'string' ? specification.name.trim() : '';
    const specValue =
      typeof specification?.value === 'string'
        ? specification.value.trim()
        : '';
    if (!name || !specValue) {
      throw new Error(
        `Cloudinary asset "${publicId}" specification ${index + 1} needs string name and value fields.`,
      );
    }
    return { name, value: specValue };
  });
}

function normalizeAsset(resource) {
  const publicId = resource?.public_id;
  if (typeof publicId !== 'string' || !publicId.trim()) {
    throw new Error('Cloudinary returned an image without a public ID.');
  }
  if (typeof resource.secure_url !== 'string' || !resource.secure_url.trim()) {
    throw new Error(
      `Cloudinary asset "${publicId}" has no secure delivery URL.`,
    );
  }

  const context = resource.context?.custom || {};
  const missingFields = REQUIRED_CONTEXT_FIELDS.filter((field) => {
    const value = context[field];
    return value === undefined || value === null || value === '';
  });
  if (missingFields.length > 0) {
    throw new Error(
      `Cloudinary asset "${publicId}" is missing context fields: ${missingFields.map((field) => `"${field}"`).join(', ')}.`,
    );
  }

  const product = {
    name: requiredText(context, 'name', publicId),
    category: requiredText(context, 'category', publicId),
    description: requiredText(context, 'description', publicId),
    brand: typeof context.brand === 'string' ? context.brand.trim() : '',
    price: optionalNumber(context, 'price', publicId, { required: true }),
    stock: optionalNumber(context, 'stock', publicId, {
      integer: true,
      required: true,
    }),
    originalPrice: optionalNumber(context, 'originalPrice', publicId),
    isFeatured: parseBoolean(context.isFeatured, 'isFeatured', publicId),
    specifications: parseSpecifications(context.specifications, publicId),
    productKey:
      typeof context.productKey === 'string' && context.productKey.trim()
        ? context.productKey.trim()
        : publicId,
    image: { public_id: publicId, url: resource.secure_url },
  };

  if (context.originalPrice === undefined || context.originalPrice === '') {
    delete product.originalPrice;
  }

  return product;
}

function normalizeCloudinaryCatalog(resources) {
  if (!Array.isArray(resources) || resources.length === 0) {
    throw new Error(
      'No Cloudinary product images were found under ecommerce/products/.',
    );
  }

  const products = new Map();
  const errors = [];

  for (const resource of resources) {
    try {
      const product = normalizeAsset(resource);
      const key = product.productKey.toLowerCase();
      const existing = products.get(key);

      if (existing) {
        const detailFields = [
          'name',
          'category',
          'description',
          'brand',
          'price',
          'stock',
          'originalPrice',
          'isFeatured',
          'specifications',
          'productKey',
        ];
        if (
          detailFields.some(
            (field) =>
              JSON.stringify(existing[field]) !==
              JSON.stringify(product[field]),
          )
        ) {
          throw new Error(
            `Cloudinary assets for productKey "${product.productKey}" have conflicting product context.`,
          );
        }
        if (
          !existing.images.some(
            (entry) => entry.public_id === product.image.public_id,
          )
        ) {
          existing.images.push(product.image);
        }
      } else {
        const { image, ...details } = product;
        products.set(key, { ...details, images: [image] });
      }
    } catch (error) {
      errors.push(error.message);
    }
  }

  if (errors.length > 0) {
    throw new Error(
      `Cloudinary catalog metadata is incomplete or invalid:\n${errors.join('\n')}`,
    );
  }

  return Array.from(products.values()).map((product) => ({
    ...product,
    seedKey: `cloudinary:${product.productKey.toLowerCase()}`,
  }));
}

module.exports = { normalizeCloudinaryCatalog };
