import * as labOrderService from '../services/labOrderService.js';
import * as labTestCatalogService from '../services/labTestCatalogService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const listOrders = async (req, res, next) => {
  try {
    const result = await labOrderService.listLabOrders(req.user, req.query);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

export const getOrderById = async (req, res, next) => {
  try {
    const order = await labOrderService.getLabOrderById(req.user, req.params.id);
    sendSuccess(res, { data: { order } });
  } catch (err) {
    next(err);
  }
};

export const createOrder = async (req, res, next) => {
  try {
    const order = await labOrderService.createLabOrder(req.body, req.user);
    sendSuccess(res, { statusCode: 201, data: { order } });
  } catch (err) {
    next(err);
  }
};

export const updateOrder = async (req, res, next) => {
  try {
    const order = await labOrderService.updateLabOrder(req.user, req.params.id, req.body);
    sendSuccess(res, { data: { order } });
  } catch (err) {
    next(err);
  }
};

export const updateOrderStatus = async (req, res, next) => {
  try {
    const order = await labOrderService.updateLabOrderStatus(req.user, req.params.id, req.body.status);
    sendSuccess(res, { data: { order } });
  } catch (err) {
    next(err);
  }
};

export const collectSample = async (req, res, next) => {
  try {
    const order = await labOrderService.collectSample(req.user, req.params.id, req.body);
    sendSuccess(res, { data: { order } });
  } catch (err) {
    next(err);
  }
};

export const enterResults = async (req, res, next) => {
  try {
    const order = await labOrderService.enterResults(req.user, req.params.id, req.body);
    sendSuccess(res, { data: { order } });
  } catch (err) {
    next(err);
  }
};

export const verifyOrder = async (req, res, next) => {
  try {
    const order = await labOrderService.verifyLabOrder(req.user, req.params.id);
    sendSuccess(res, { data: { order } });
  } catch (err) {
    next(err);
  }
};

export const reviewOrder = async (req, res, next) => {
  try {
    const order = await labOrderService.reviewLabOrder(req.user, req.params.id);
    sendSuccess(res, { data: { order } });
  } catch (err) {
    next(err);
  }
};

export const correctOrder = async (req, res, next) => {
  try {
    const order = await labOrderService.correctLabOrder(req.user, req.params.id, req.body);
    sendSuccess(res, { data: { order } });
  } catch (err) {
    next(err);
  }
};

export const getReportById = async (req, res, next) => {
  try {
    const report = await labOrderService.getLabReportById(req.user, req.params.id);
    sendSuccess(res, { data: { report } });
  } catch (err) {
    next(err);
  }
};

// ---------------------------------------------------------------------------
// Test catalog
// ---------------------------------------------------------------------------

export const listTests = async (req, res, next) => {
  try {
    const result = await labTestCatalogService.listTestCatalog(req.query);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

export const getTestById = async (req, res, next) => {
  try {
    const test = await labTestCatalogService.getTestCatalogById(req.params.id);
    sendSuccess(res, { data: { test } });
  } catch (err) {
    next(err);
  }
};

export const createTest = async (req, res, next) => {
  try {
    const test = await labTestCatalogService.createTestCatalog(req.body, req.user);
    sendSuccess(res, { statusCode: 201, data: { test } });
  } catch (err) {
    next(err);
  }
};

export const updateTest = async (req, res, next) => {
  try {
    const test = await labTestCatalogService.updateTestCatalog(req.params.id, req.body, req.user);
    sendSuccess(res, { data: { test } });
  } catch (err) {
    next(err);
  }
};
