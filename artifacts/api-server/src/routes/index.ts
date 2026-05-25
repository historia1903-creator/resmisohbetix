import { Router, type IRouter } from "express";
import healthRouter from "./health";
import messagesRouter from "./messages";
import usersRouter from "./users";
import uploadRouter from "./upload";
import authRouter from "./auth";
import goldRouter from "./gold";
import accountRouter from "./account";
import profileRouter from "./profile";
import chatProfilesRouter from "./chatProfiles";
import blocksRouter from "./blocks";
import membersRouter from "./members";
import adminRouter from "./admin";
import moderationRouter from "./moderation";
import youtubeRouter from "./youtube";
import voiceRoomsRouter from "./voiceRooms";
import vipRouter from "./vip";

const router: IRouter = Router();

router.use(healthRouter);
router.use(messagesRouter);
router.use(usersRouter);
router.use(uploadRouter);
router.use(authRouter);
router.use(goldRouter);
router.use(accountRouter);
router.use(profileRouter);
router.use(chatProfilesRouter);
router.use(blocksRouter);
router.use(membersRouter);
router.use(adminRouter);
router.use(moderationRouter);
router.use(youtubeRouter);
router.use(voiceRoomsRouter);
router.use(vipRouter);

export default router;
