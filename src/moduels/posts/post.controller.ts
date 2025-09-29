import { Router } from "express";
import * as PV from "./post.validation";
import PS from "./post.services";
import { Validation } from "../../middleware/validation";
import { fileValidation, multerCloud } from "../../middleware/multer";
import { Authentication } from "../../middleware/authentication";

const postRouter = Router();

postRouter.post("/createPost", Authentication(), multerCloud({ fileTypes: fileValidation.image }).array("attachments", 2),
    Validation(PV.createPostSchema), PS.createPost);


postRouter.patch("/:postId", Authentication(), Validation(PV.likePostSchema), PS.likePost);


postRouter.patch("/update/:postId", Authentication(), multerCloud({ fileTypes: fileValidation.image }).array("attachments", 2),
    Validation(PV.updatePostSchema), PS.updatePost);



export default postRouter;
