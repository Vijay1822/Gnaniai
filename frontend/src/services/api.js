
const API_URL = import.meta.env.VITE_API_URL;
const BUSINESS_ID = import.meta.env.VITE_BUSINESS_ID;

// Fetch products for the current business
export const getProducts = async () => {
  try {
    const response = await fetch(
      `${API_URL}/products?businessId=${BUSINESS_ID}`
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || 'Failed to fetch products');
    }

    return result.data;
  } catch (error) {
    console.error('API Error:', error.message);
    throw error;
  }
};


export const addProduct = async (productData) => {
  const response = await fetch(`${API_URL}/products`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      businessId: BUSINESS_ID,
      ...productData,
    }),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || 'Failed to add product');
  }

  return result.data;
};

// Fetch business details
export const getBusiness = async () => {
  const response = await fetch(`${API_URL}/businesses`);

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || 'Failed to fetch business');
  }

  return result.data;
};

export const updateProduct = async (productId, productData) => {
  const response = await fetch(`${API_URL}/products/${productId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(productData),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || 'Failed to update product');
  }

  return result.data;
};

export const deleteProduct = async (productId) => {
  const response = await fetch(`${API_URL}/products/${productId}`, {
    method: 'DELETE',
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || 'Failed to delete product');
  }

  return result;
};

export const createSale = async (saleData) => {
  try {
    const response = await fetch(`${API_URL}/sales`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        businessId: BUSINESS_ID,
        ...saleData,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to complete sale");
    }

    return data;
  } catch (error) {
    console.error("Create Sale Error:", error);
    throw error;
  }
};

export const getSales = async (filters = {}) => {
  const params = new URLSearchParams({
    businessId: BUSINESS_ID,
  });

  if (filters.paymentMethod && filters.paymentMethod !== "All") {
    params.append("paymentMethod", filters.paymentMethod);
  }

  if (filters.startDate) {
    params.append("startDate", filters.startDate);
  }

  if (filters.endDate) {
    params.append("endDate", filters.endDate);
  }

  const response = await fetch(`${API_URL}/sales?${params.toString()}`);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to fetch sales");
  }

  return data;
};

export const getBusinessDetective = async () => {
  const response = await fetch(
    `${API_URL}/detective?businessId=${BUSINESS_ID}`
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Business analysis failed");
  }

  return data;
};
