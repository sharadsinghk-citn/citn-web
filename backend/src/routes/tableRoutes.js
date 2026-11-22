// backend/src/routes/tableRoutes.js (NEW FILE - name it this way)


const express = require("express");
const auth = require("../middleware/auth");
const roleCheck = require("../middleware/roleCheck");
const tableController = require("../controllers/tableController");
const adminController = require("../controllers/adminController");
const router = express.Router();

// Protect all routes
router.use(auth);
router.use(roleCheck("admin"));

// Table management routes
router.get("/tables", tableController.getAllTables);
router.get("/table/:table/schema", tableController.getTableSchema);
router.get("/table/:table/data", tableController.getTableData);
router.post("/table/:table/data", tableController.insertTableData);
router.put("/table/:table/pk/:pk/id/:id", tableController.updateTableData);
router.delete("/table/:table/pk/:pk/id/:id", tableController.deleteTableData);
router.get("/table/:table/relationships", tableController.getTableRelationships);
router.get("/table/:table/constraints", tableController.getTableConstraints);
router.post("/search", tableController.searchAcrossTables);
router.get(
  "/table/:table/inferred-relationships",
  tableController.getInferredRelationships
);


// Bulk operations
router.post("/table/:table/pk/:pk/bulk-delete", tableController.bulkDeleteTableData);

// Manage metadata + Export
router.get("/manage", adminController.getAllTablesForManagement);
router.get("/export/:table", adminController.exportTableData);
router.get("/table/:table/export", adminController.exportTableData);

module.exports = router;