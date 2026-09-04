import * as hospitalInventoryService from '../services/hospitalInventoryService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const listItems = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await hospitalInventoryService.listItems(req.user, req.query) });
  } catch (err) {
    next(err);
  }
};

export const getItemById = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { item: await hospitalInventoryService.getItemById(req.params.id) } });
  } catch (err) {
    next(err);
  }
};

export const createItem = async (req, res, next) => {
  try {
    sendSuccess(res, { statusCode: 201, data: { item: await hospitalInventoryService.createItem(req.body, req.user) } });
  } catch (err) {
    next(err);
  }
};

export const updateItem = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { item: await hospitalInventoryService.updateItem(req.params.id, req.body, req.user) } });
  } catch (err) {
    next(err);
  }
};

const wrap = (fn) => async (req, res, next) => {
  try {
    sendSuccess(res, { data: { item: await fn(req.params.id, req.body, req.user) } });
  } catch (err) {
    next(err);
  }
};

export const stockIn = wrap(hospitalInventoryService.stockIn);
export const stockOut = wrap(hospitalInventoryService.stockOut);
export const adjustQuantity = wrap(hospitalInventoryService.adjustQuantity);
export const assignItem = wrap(hospitalInventoryService.assignItem);
export const transferItem = wrap(hospitalInventoryService.transferItem);
export const returnItem = wrap(hospitalInventoryService.returnItem);
export const markDamaged = wrap(hospitalInventoryService.markDamaged);
export const sendForMaintenance = wrap(hospitalInventoryService.sendForMaintenance);
export const returnFromMaintenance = wrap(hospitalInventoryService.returnFromMaintenance);
export const retireItem = wrap(hospitalInventoryService.retireItem);

export const listTransactions = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await hospitalInventoryService.listTransactions(req.query) });
  } catch (err) {
    next(err);
  }
};

export const getSummary = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await hospitalInventoryService.getSummary() });
  } catch (err) {
    next(err);
  }
};
