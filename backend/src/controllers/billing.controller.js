import * as billingServiceCatalogService from '../services/billingServiceCatalogService.js';
import * as billService from '../services/billService.js';
import * as paymentService from '../services/paymentService.js';
import * as billingSourceService from '../services/billingSourceService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

// --- Service catalog --------------------------------------------------

export const listServices = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await billingServiceCatalogService.listServices(req.query) });
  } catch (err) {
    next(err);
  }
};

export const getServiceById = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { service: await billingServiceCatalogService.getServiceById(req.params.id) } });
  } catch (err) {
    next(err);
  }
};

export const createService = async (req, res, next) => {
  try {
    sendSuccess(res, {
      statusCode: 201,
      data: { service: await billingServiceCatalogService.createService(req.body, req.user) },
    });
  } catch (err) {
    next(err);
  }
};

export const updateService = async (req, res, next) => {
  try {
    sendSuccess(res, {
      data: { service: await billingServiceCatalogService.updateService(req.params.id, req.body, req.user) },
    });
  } catch (err) {
    next(err);
  }
};

// --- Bills ----------------------------------------------------------------

export const listBills = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await billService.listBills(req.user, req.query) });
  } catch (err) {
    next(err);
  }
};

export const getBillById = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { bill: await billService.getBillById(req.user, req.params.id) } });
  } catch (err) {
    next(err);
  }
};

export const logPrintBill = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await billService.logPrintBill(req.user, req.params.id) });
  } catch (err) {
    next(err);
  }
};

export const createBill = async (req, res, next) => {
  try {
    sendSuccess(res, { statusCode: 201, data: { bill: await billService.createBill(req.body, req.user) } });
  } catch (err) {
    next(err);
  }
};

export const updateBill = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { bill: await billService.updateBill(req.user, req.params.id, req.body) } });
  } catch (err) {
    next(err);
  }
};

export const issueBill = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { bill: await billService.issueBill(req.user, req.params.id) } });
  } catch (err) {
    next(err);
  }
};

export const cancelBill = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { bill: await billService.cancelBill(req.user, req.params.id, req.body.reason) } });
  } catch (err) {
    next(err);
  }
};

export const addItem = async (req, res, next) => {
  try {
    const result = await billService.appendItemToBill(req.user, req.params.id, req.body);
    sendSuccess(res, { statusCode: 201, data: result });
  } catch (err) {
    next(err);
  }
};

const chargeFrom = (sourceType) => async (req, res, next) => {
  try {
    const bill = await billingSourceService.chargeFromSource(req.user, req.params.id, { sourceType, ...req.body });
    sendSuccess(res, { statusCode: 201, data: { bill } });
  } catch (err) {
    next(err);
  }
};

export const chargeFromLab = chargeFrom('Lab');
export const chargeFromRadiology = chargeFrom('Radiology');
export const chargeFromPharmacy = chargeFrom('Medicine');

// --- Payments ---------------------------------------------------------

export const listPayments = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await paymentService.listPayments(req.user, req.query) });
  } catch (err) {
    next(err);
  }
};

export const getPaymentById = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { payment: await paymentService.getPaymentById(req.user, req.params.id) } });
  } catch (err) {
    next(err);
  }
};

export const recordPayment = async (req, res, next) => {
  try {
    const result = await paymentService.recordPayment(req.user, req.params.id, req.body);
    sendSuccess(res, { statusCode: 201, data: result });
  } catch (err) {
    next(err);
  }
};

export const refundPayment = async (req, res, next) => {
  try {
    const result = await paymentService.refundPayment(req.user, req.params.id, req.body);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};
