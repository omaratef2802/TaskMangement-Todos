const mongoose = require("mongoose");
const SavedView = require("../modules/dbSavedView");
const ApiError = require("../utils/ApiError");

const allowedFields = ["q", "status", "priority", "dueFrom", "dueTo", "sortBy", "order", "assigneeId"];
const cleanFilters = (value = {}) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ApiError(400, "Invalid saved view filters");
  const filters = {};
  for (const field of allowedFields) {
    const item = value[field];
    if (item === undefined || item === null || item === "") continue;
    if (typeof item !== "string" || item.length > 120) throw new ApiError(400, `Invalid ${field} filter`);
    filters[field] = item;
  }
  if (filters.status && !["not-started", "in-progress", "done"].includes(filters.status)) throw new ApiError(400, "Invalid status filter");
  if (filters.priority && !["low", "medium", "high"].includes(filters.priority)) throw new ApiError(400, "Invalid priority filter");
  if (filters.order && !["asc", "desc"].includes(filters.order)) throw new ApiError(400, "Invalid sort order");
  if (filters.sortBy && !["createdAt", "updatedAt", "deadline", "priority", "title"].includes(filters.sortBy)) throw new ApiError(400, "Invalid sort field");
  return filters;
};
const listSavedViews = async (userId) => SavedView.find({ userId }).sort({ updatedAt: -1 }).lean();
const createSavedView = async (userId, payload = {}) => {
  const name = typeof payload.name === "string" ? payload.name.trim() : "";
  if (!name || name.length > 60) throw new ApiError(400, "View name must be between 1 and 60 characters");
  try {
    return await SavedView.create({ userId, name, filters: cleanFilters(payload.filters) });
  } catch (error) {
    if (error.code === 11000) throw new ApiError(409, "A saved view with this name already exists");
    throw error;
  }
};
const deleteSavedView = async (userId, id) => {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(400, "Invalid saved view ID");
  const result = await SavedView.deleteOne({ _id: id, userId });
  if (!result.deletedCount) throw new ApiError(404, "Saved view not found");
  return { deleted: true };
};
module.exports = { listSavedViews, createSavedView, deleteSavedView };
