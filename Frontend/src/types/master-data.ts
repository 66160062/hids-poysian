export interface Room {
  roomId: number;
  roomName: string;
  roomNameEn?: string | null;
}

export interface CreateRoomDto {
  roomName: string;
  roomNameEn?: string | null;
}

export interface UpdateRoomDto {
  roomName?: string;
  roomNameEn?: string | null;
}

export interface SubRoom {
  subRoomId: number;
  roomName: string;
  roomNameEn?: string | null;
}

export interface CreateSubRoomDto {
  roomName: string;
  roomNameEn?: string | null;
}

export interface UpdateSubRoomDto {
  roomName?: string;
  roomNameEn?: string | null;
}

export interface DefectCategory {
  categoryId: number;
  name: string;
  nameEn?: string | null;
  subCategories?: DefectSubCategory[];
}

export interface CreateDefectCategoryDto {
  name: string;
  nameEn?: string | null;
}

export interface UpdateDefectCategoryDto {
  name?: string;
  nameEn?: string | null;
}

export interface DefectSubCategory {
  subCategoryId: number;
  name: string;
  nameEn?: string | null;
  category?: DefectCategory;
}

export interface CreateDefectSubCategoryDto {
  name: string;
  nameEn?: string | null;
  categoryId: number;
}

export interface UpdateDefectSubCategoryDto {
  name?: string;
  nameEn?: string | null;
  categoryId?: number;
}

export interface Floor {
  floorId: number;
  label: string;
  labelEn?: string | null;
  floorOrder?: number;
}

export interface CreateFloorDto {
  label: string;
  labelEn?: string | null;
  floorOrder?: number;
}

export interface UpdateFloorDto {
  label?: string;
  labelEn?: string | null;
  floorOrder?: number;
}

export interface SummaryTemplateOptionMaster {
  optionId: number;
  value: string;
  valueEn?: string | null;
  group?: string | null;
  groupEn?: string | null;
  type: string;
  isActive?: boolean;
  sortOrder?: number;
}

export interface SummaryTemplateMaster {
  templateId: number;
  category: string;
  categoryEn?: string | null;
  label: string;
  labelEn?: string | null;
  isActive?: boolean;
  sortOrder?: number;
  options: SummaryTemplateOptionMaster[];
}

export interface CreateSummaryTemplateDto {
  category: string;
  categoryEn?: string;
  label: string;
  labelEn?: string;
  isActive?: boolean;
  sortOrder?: number;
}

export interface UpdateSummaryTemplateDto {
  category?: string;
  categoryEn?: string;
  label?: string;
  labelEn?: string;
  isActive?: boolean;
  sortOrder?: number;
}

export interface CreateSummaryTemplateOptionDto {
  templateId: number;
  value: string;
  valueEn?: string;
  group?: string;
  groupEn?: string;
  type?: 'radio' | 'checkbox';
  isActive?: boolean;
  sortOrder?: number;
}

export interface UpdateSummaryTemplateOptionDto {
  templateId?: number;
  value?: string;
  valueEn?: string;
  group?: string;
  groupEn?: string;
  type?: 'radio' | 'checkbox';
  isActive?: boolean;
  sortOrder?: number;
}

