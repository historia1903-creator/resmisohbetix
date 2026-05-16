import { Router, type IRouter } from "express";
import healthRouter from "./health";
import messagesRouter from "./messages";
import usersRouter from "./users";
import uploadRouter from "./upload";
import authRouter from "./auth";
import goldRouter from "./gold";
import accountRouter from "./account";

const router: IRouter = Router();

router.use(healthRouter);
router.use(messagesRouter);
router.use(usersRouter);
router.use(uploadRouter);
router.use(authRouter);
router.use(goldRouter);
router.use(accountRouter);

export default router;
