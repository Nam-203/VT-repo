import { BadRequestException } from '@nestjs/common';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { extname } from 'path';
import { Request } from 'express';
import {diskStorage} from 'multer'
import * as fs from 'fs';

export const multerConfig: MulterOptions = {
  storage: diskStorage({
    destination: (req: Request, file: Express.Multer.File, callback: (error: Error | null, destination: string) => void) => {
      let destinationPath: string;
      if (file.fieldname === 'avatar') {
        destinationPath = './public/uploads/avatars';
      } else if (file.fieldname === 'video') {
        destinationPath = './public/uploads/videos';
      } else {
        destinationPath = './public/files';
      }
      // Ensure the directory exists
      fs.mkdirSync(destinationPath, { recursive: true });


      callback(null, destinationPath);
    },
    filename: (req: Request, file: Express.Multer.File, callback: (error: Error | null, filename: string) => void) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      const ext = extname(file.originalname);
      const filename = `${uniqueSuffix}${ext}`;
      callback(null, filename);
    }
  }),
  fileFilter: (req: Request, file: Express.Multer.File, callback: (error: Error | null, acceptFile: boolean) => void) => {
    const fileType = extname(file.originalname).toLowerCase();
    
    const allowedImageTypes = /\.(jpg|jpeg|png|gif|webp)$/;
    const allowedVideoTypes = /\.(mp4|mov|avi)$/;
    
    if (!allowedImageTypes.test(fileType) && !allowedVideoTypes.test(fileType)) {
      return callback(new BadRequestException('Invalid file type (only jpg, jpeg, png, mp4, mov, avi).'), false);
    }
    
    callback(null, true);
  },
  limits: {
    fileSize: 10 * 1024 * 1024 
  }
};
