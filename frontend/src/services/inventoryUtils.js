
export const getLowStockItems = (products) => {
  return products.filter(
    (product) => product.currentStock <= product.minimumStock
  );
};

export const getInventoryValue = (products) => {
  return products.reduce(
    (total, product) =>
      total + product.currentStock * product.costPrice,
    0
  );
};

export const getPotentialRevenue = (products) => {
  return products.reduce(
    (total, product) =>
      total + product.currentStock * product.sellingPrice,
    0
  );
};

export const getReorderQuantity = (product) => {
  return Math.max(
    product.minimumStock * 2 - product.currentStock,
    0
  );
};
