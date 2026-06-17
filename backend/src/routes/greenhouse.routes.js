import { Router } from "express";
import {
    createGreenhouse,
    getUserGreenhouses,
    updateGreenhouse,
    deleteGreenhouse,
    getGreenhouseById
} from "../controllers/greenhouse.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();
router.use(verifyJWT);
router
    .route("/")
    .get(getUserGreenhouses)
    .post(createGreenhouse);
router
    .route("/:greenhouseId")
    .get(getGreenhouseById)
    .patch(updateGreenhouse)
    .delete(deleteGreenhouse);

export default router;
