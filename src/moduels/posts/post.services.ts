import { NextFunction, Request, Response } from "express";
import userModel, { GenderType, ProviderType, RoleType, } from "../../DataBase/models/user.model";
import { AppError } from "../../utils/classError";
import { UserRepository } from "../../repositories/user.repositories";
import postModel, { IPost, PostAvailabilltyEunm } from "../../DataBase/models/post.model";
import { PostRepository } from "../../repositories/post.repositories";
import { deleteFiles, uploadFiles } from "../../utils/s3.config";
import { v4 as uuidv4 } from "uuid";
import { ActionEnum, LikePostDto, LikePostQueryDto } from "./post.validation";
import { UpdateQuery } from "mongoose";
import { throws } from "node:assert";


class PostServices {
  private _userModel = new UserRepository(userModel);
  private _postModel = new PostRepository(postModel);

  constructor() { }

  createPost = async (req: Request, res: Response, next: NextFunction) => {
    if (
      req?.body?.tags?.length &&
      (await this._userModel.find({ _id: { $in: req.body.tags } })).length !==
      req.body.tags.length
    ) {
      throw new AppError("invalid user id", 400);
    }

    const assetFolderId = uuidv4();

    let attachments;
    if (req?.files?.length) {
      attachments = await uploadFiles({
        files: req.files as Express.Multer.File[],
        path: `users/${req?.user?._id}/posts/${assetFolderId}`,
      });
    }

    const post = await this._postModel.create({
      ...req.body,
      attachments,
      assetFolderId,
      createdBy: req.user?._id
    })


    if (!post) {
      await deleteFiles({ Key: attachments || [] })
      throw new AppError("faild to create post", 500);

    }

    return res.status(201).json({ message: "success", post });
  };


  likePost = async (req: Request, res: Response, next: NextFunction) => {
    const { postId }: LikePostDto = req.params as LikePostDto
    const { action }: LikePostQueryDto = req.query as LikePostQueryDto

    let updateQuerey: UpdateQuery<IPost> = { $addToSet: { likes: req.user?._id } }

    if (action === ActionEnum.unlike) {
      updateQuerey = { $pull: { likes: req.user?._id } }
    }



    const post = await this._postModel.findOneAndUpdate({
      _id: postId,
      $or: [
        { availabillty: PostAvailabilltyEunm.public },
        { availabillty: PostAvailabilltyEunm.private, createdBy: req.user?._id },
        { availabillty: PostAvailabilltyEunm.friends, createdBy: { $in: [...(req.user?.friends || []), req.user?._id] } }
      ]
    },
      updateQuerey,
      { new: true }
    )


    if (!post) {
      throw new AppError("post not found ", 404);

    }
    return res.status(201).json({ message: `${action}`, post })
  }


  updatePost = async (req: Request, res: Response, next: NextFunction) => {
    const { postId }: LikePostDto = req.params as LikePostDto





    const post = await this._postModel.findOne({
      _id: postId,
      createdBy: req.user?._id,
      $or: [
        { paranoid: false },
        { paranoid: { $exists: false } }
      ]
    });



    if (!post) {
      throw new AppError("post not found ", 404);
    }

    if (req?.body.content) {
      post.content = req.body.content
    }
    if (req?.body.availabillty) {
      post.availabillty = req.body.availabillty
    }
    if (req?.body.allowComments) {
      post.allowComments = req.body.allowComments
    }

    if (req?.body?.tags?.length) {
      if (req?.body?.tags?.length && (await this._userModel.find({ _id: { $in: req.body.tags } })).length !== req.body.tags.length) {
        throw new AppError("invalid user id", 400);
      }
      post.tags = req.body.tags
    }




    await post.save()


    return res.status(201).json({
      message: "Post updated successfully",
      post,
    });
  }






}

export default new PostServices();
