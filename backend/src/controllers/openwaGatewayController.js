/**
 * Admin endpoints that let the CITN portal manage its OpenWA WhatsApp session.
 * Mounted under /api/admin/communication (JWT auth + admin role are applied by the router).
 */
const gateway = require("../services/communication/openwaGateway");

function sendError(res, err) {
  const status = err instanceof gateway.OpenWaGatewayError ? err.status : 500;
  res.status(status).json({ message: err.message, code: err.code || "INTERNAL_ERROR" });
}

exports.getStatus = async (req, res) => {
  try {
    res.json(await gateway.getGatewayStatus());
  } catch (err) {
    sendError(res, err);
  }
};

exports.runAction = async (req, res) => {
  try {
    res.json(await gateway.runSessionAction(String(req.params.action || "")));
  } catch (err) {
    sendError(res, err);
  }
};

exports.getQr = async (req, res) => {
  try {
    res.json(await gateway.getGatewayQr());
  } catch (err) {
    sendError(res, err);
  }
};
