<template>
  <q-page class="admin-master-data-page bg-grey-1 q-pb-xl relative-position">
    <!-- Loading Indicator -->
    <q-inner-loading :showing="initialLoading" style="z-index: 100">
      <IconBounceSpinner icon="dashboard_customize" size="64px" color="primary" />
    </q-inner-loading>

    <!-- Header Section -->
    <div class="q-px-md q-pt-md q-pb-sm text-dark header-bg">
      <div class="q-mb-md">
        <!-- <div class="text-h6 text-weight-bold text-dark">
          {{ t('adminManage.masterData.title') }}
        </div> -->
        <div class="text-caption text-weight">
          {{ t('adminManage.masterData.subtitle') }}
        </div>
      </div>

      <!-- KPI Summary Cards -->
      <div class="kpi-row row q-col-gutter-sm q-mb-md">
        <div class="kpi-col col-4 col-md">
          <q-card
            flat
            bordered
            class="kpi-card theme-rooms shadow-1 cursor-pointer"
            :class="{ 'kpi-card--active': activeTab === 'rooms' }"
            v-ripple
            tabindex="0"
            role="button"
            @click="activeTab = 'rooms'"
            @keyup.enter="activeTab = 'rooms'"
          >
            <q-card-section class="q-pa-sm row items-center no-wrap">
              <q-avatar class="tone-avatar" icon="meeting_room" size="40px" />
              <div class="q-ml-sm">
                <div class="text-caption text-grey-7">{{ t('adminManage.masterData.kpiMainRooms') }}</div>
                <div class="text-h6 text-weight-bold text-dark">{{ store.rooms.length }}</div>
              </div>
            </q-card-section>
          </q-card>
        </div>
        <div class="kpi-col col-4 col-md">
          <q-card
            flat
            bordered
            class="kpi-card theme-subrooms shadow-1 cursor-pointer"
            :class="{ 'kpi-card--active': activeTab === 'subRooms' }"
            v-ripple
            tabindex="0"
            role="button"
            @click="activeTab = 'subRooms'"
            @keyup.enter="activeTab = 'subRooms'"
          >
            <q-card-section class="q-pa-sm row items-center no-wrap">
              <q-avatar class="tone-avatar" icon="sensor_door" size="40px" />
              <div class="q-ml-sm">
                <div class="text-caption text-grey-7">{{ t('adminManage.masterData.kpiSubRooms') }}</div>
                <div class="text-h6 text-weight-bold text-dark">{{ store.subRooms.length }}</div>
              </div>
            </q-card-section>
          </q-card>
        </div>
        <div class="kpi-col col-4 col-md">
          <q-card
            flat
            bordered
            class="kpi-card theme-floors shadow-1 cursor-pointer"
            :class="{ 'kpi-card--active': activeTab === 'floors' }"
            v-ripple
            tabindex="0"
            role="button"
            @click="activeTab = 'floors'"
            @keyup.enter="activeTab = 'floors'"
          >
            <q-card-section class="q-pa-sm row items-center no-wrap">
              <q-avatar class="tone-avatar" icon="layers" size="40px" />
              <div class="q-ml-sm">
                <div class="text-caption text-grey-7">{{ t('adminManage.masterData.kpiFloors') }}</div>
                <div class="text-h6 text-weight-bold text-dark">{{ store.floors.length }}</div>
              </div>
            </q-card-section>
          </q-card>
        </div>
        <div class="kpi-col col-4 col-md">
          <q-card
            flat
            bordered
            class="kpi-card theme-categories shadow-1 cursor-pointer"
            :class="{ 'kpi-card--active': activeTab === 'defectCategories' }"
            v-ripple
            tabindex="0"
            role="button"
            @click="activeTab = 'defectCategories'"
            @keyup.enter="activeTab = 'defectCategories'"
          >
            <q-card-section class="q-pa-sm row items-center no-wrap">
              <q-avatar class="tone-avatar" icon="category" size="40px" />
              <div class="q-ml-sm">
                <div class="text-caption text-grey-7">{{ t('adminManage.masterData.kpiCategories') }}</div>
                <div class="text-h6 text-weight-bold text-dark">{{ store.defectCategories.length }}</div>
              </div>
            </q-card-section>
          </q-card>
        </div>
        <div class="kpi-col col-4 col-md">
          <q-card
            flat
            bordered
            class="kpi-card theme-subcats shadow-1 cursor-pointer"
            :class="{ 'kpi-card--active': activeTab === 'defectSubCategories' }"
            v-ripple
            tabindex="0"
            role="button"
            @click="activeTab = 'defectSubCategories'"
            @keyup.enter="activeTab = 'defectSubCategories'"
          >
            <q-card-section class="q-pa-sm row items-center no-wrap">
              <q-avatar class="tone-avatar" icon="format_list_bulleted" size="40px" />
              <div class="q-ml-sm">
                <div class="text-caption text-grey-7">{{ t('adminManage.masterData.kpiSubCategories') }}</div>
                <div class="text-h6 text-weight-bold text-dark">{{ store.defectSubCategories.length }}</div>
              </div>
            </q-card-section>
          </q-card>
        </div>
        <div class="kpi-col col-4 col-md">
          <q-card
            flat
            bordered
            class="kpi-card theme-summary shadow-1 cursor-pointer"
            :class="{ 'kpi-card--active': activeTab === 'summaryTemplates' }"
            v-ripple
            tabindex="0"
            role="button"
            @click="activeTab = 'summaryTemplates'"
            @keyup.enter="activeTab = 'summaryTemplates'"
          >
            <q-card-section class="q-pa-sm row items-center no-wrap">
              <q-avatar class="tone-avatar" icon="fact_check" size="40px" />
              <div class="q-ml-sm">
                <div class="text-caption text-grey-7">{{ t('adminManage.masterData.kpiSummaryTemplates') }}</div>
                <div class="text-h6 text-weight-bold text-dark">{{ store.summaryTemplates.length }}</div>
              </div>
            </q-card-section>
          </q-card>
        </div>
      </div>

      <!-- Search Bar -->
      <div class="row q-gutter-x-sm no-wrap items-center">
        <q-input
          v-model="searchQuery"
          dense
          borderless
          rounded
          :placeholder="t('adminManage.masterData.searchPlaceholder')"
          class="search-input col"
          hide-bottom-space
        >
          <template #prepend>
            <q-icon name="search" color="grey-7" />
          </template>
          <template #append v-if="searchQuery">
            <q-icon name="close" class="cursor-pointer" @click="searchQuery = ''" />
          </template>
        </q-input>

        <!-- Round Tune Filter Button (หมวดตำหนิ — เฉพาะแท็บประเภทตำหนิย่อย) -->
        <q-btn
          v-if="activeTab === 'defectSubCategories'"
          round
          unelevated
          :color="selectedCategoryFilter !== 'ALL' ? 'primary' : 'white'"
          :text-color="selectedCategoryFilter !== 'ALL' ? 'white' : 'primary'"
          icon="tune"
          class="shadow-1 shrink-0"
          style="height: 44px; width: 44px; min-height: 44px; min-width: 44px"
        >
          <q-badge
            v-if="selectedCategoryFilter !== 'ALL'"
            color="red"
            floating
            rounded
            style="top: 2px; right: 2px"
          >
            1
          </q-badge>

          <q-menu anchor="bottom right" self="top right" :offset="[0, 8]" class="rounded-borders shadow-3">
            <q-list style="min-width: 230px" class="q-py-xs">
              <q-item-label header class="text-caption text-weight-bold text-grey-7">
                {{ t('adminManage.masterData.filterCategory') }}
              </q-item-label>
              <q-item
                v-for="opt in categoryOptionsWithAll"
                :key="String(opt.value)"
                clickable
                v-close-popup
                :active="selectedCategoryFilter === opt.value"
                active-class="bg-blue-1 text-primary text-weight-bold"
                @click="selectedCategoryFilter = opt.value"
              >
                <q-item-section>
                  <q-item-label>{{ opt.label }}</q-item-label>
                </q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-btn>

        <!-- Round Tune Filter Button (หมวดสรุปรายงาน & สถานะ — เฉพาะแท็บสรุปรายงาน) -->
        <q-btn
          v-if="activeTab === 'summaryTemplates'"
          round
          unelevated
          :color="activeSummaryFilterCount > 0 ? 'primary' : 'white'"
          :text-color="activeSummaryFilterCount > 0 ? 'white' : 'primary'"
          icon="tune"
          class="shadow-1 shrink-0"
          style="height: 44px; width: 44px; min-height: 44px; min-width: 44px"
        >
          <q-badge
            v-if="activeSummaryFilterCount > 0"
            color="red"
            floating
            rounded
            style="top: 2px; right: 2px"
          >
            {{ activeSummaryFilterCount }}
          </q-badge>

          <q-menu anchor="bottom right" self="top right" :offset="[0, 8]" class="rounded-borders shadow-3">
            <q-list style="min-width: 230px" class="q-py-xs">
              <q-item-label header class="text-caption text-weight-bold text-grey-7">
                {{ t('adminManage.masterData.filterSummaryStatus') }}
              </q-item-label>
              <q-item
                v-for="opt in summaryStatusFilterOptions"
                :key="opt.value"
                clickable
                v-close-popup
                :active="selectedSummaryStatusFilter === opt.value"
                active-class="bg-blue-1 text-primary text-weight-bold"
                @click="selectedSummaryStatusFilter = opt.value"
              >
                <q-item-section>
                  <q-item-label>{{ opt.label }}</q-item-label>
                </q-item-section>
              </q-item>

              <q-separator class="q-my-xs" />

              <q-item-label header class="text-caption text-weight-bold text-grey-7">
                {{ t('adminManage.masterData.filterSummaryCategory') }}
              </q-item-label>
              <q-item
                v-for="opt in summaryCategoryOptionsWithAll"
                :key="opt.value"
                clickable
                v-close-popup
                :active="selectedSummaryCategoryFilter === opt.value"
                active-class="bg-blue-1 text-primary text-weight-bold"
                @click="selectedSummaryCategoryFilter = opt.value"
              >
                <q-item-section>
                  <q-item-label>{{ opt.label }}</q-item-label>
                </q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-btn>
      </div>

      <!-- Action Buttons Row -->
      <div class="row items-center justify-end q-mt-sm">
        <div class="col-12 col-sm-auto">
          <q-btn
            unelevated
            color="primary"
            icon="add"
            :label="t('adminManage.masterData.addNew')"
            class="full-width action-btn-primary shadow-1"
            no-caps
            @click="handleAddNew"
          />
        </div>
      </div>
    </div>

    <!-- Main Content Area -->
    <div class="q-px-md q-pt-sm q-pb-md">
      <!-- 1. ประเภทงาน (Defect Categories) View with Entire Clickable Card -->
      <div v-if="activeTab === 'defectCategories'">
        <div v-if="filteredCategories.length === 0" class="text-center q-py-xl text-grey-6">
          <q-icon name="folder_off" size="64px" class="q-mb-md" />
          <div>{{ t('adminManage.masterData.noCategoriesFound') }}</div>
        </div>

        <div v-else class="row q-col-gutter-md">
          <div
            v-for="cat in paginatedCategories"
            :key="cat.categoryId"
            class="col-12 col-sm-6 col-md-4"
          >
            <AdminMasterDataCard
              class="theme-categories"
              :title="cat.name"
              :subtitle="cat.nameEn"
              :id="cat.categoryId"
              @open="openCategoryDrillDown(cat)"
              @edit="openCategoryModal(cat)"
              @delete="confirmDelete('category', cat.categoryId, cat.name)"
            >
              <template #tags>
                <q-badge color="orange-1" text-color="orange-9" class="tag-badge">
                  <q-icon name="report_problem" size="14px" class="q-mr-xs" />
                  {{ t('adminManage.masterData.defectsCount', { count: getSubCategoriesCount(cat.categoryId) }) }}
                </q-badge>
              </template>
              <template #action>
                <div class="row items-center tone-text text-weight-bold text-caption">
                  {{ t('adminManage.masterData.tapToViewDefects') }}
                  <q-icon name="chevron_right" size="20px" />
                </div>
              </template>
            </AdminMasterDataCard>
          </div>
        </div>

        <!-- Pagination Controls -->
        <div v-if="maxPageCategories > 1" class="row justify-center q-mt-lg">
          <q-pagination
            v-model="pageCategories"
            :max="maxPageCategories"
            :max-pages="5"
            direction-links
            boundary-links
            color="primary"
            active-color="primary"
            active-text-color="white"
          />
        </div>
      </div>

      <!-- 2. ประเภทห้องหลัก (Rooms) View -->
      <div v-else-if="activeTab === 'rooms'">
        <div v-if="filteredRooms.length === 0" class="text-center q-py-xl text-grey-6">
          <q-icon name="meeting_room" size="64px" class="q-mb-md" />
          <div>{{ t('adminManage.masterData.noRoomsFound') }}</div>
        </div>

        <div v-else class="row q-col-gutter-md">
          <div
            v-for="room in paginatedRooms"
            :key="room.roomId"
            class="col-12 col-sm-6 col-md-4"
          >
            <AdminMasterDataCard
              class="theme-rooms"
              :title="room.roomName"
              :subtitle="room.roomNameEn"
              :id="room.roomId"
              @open="openRoomModal(room)"
              @edit="openRoomModal(room)"
              @delete="confirmDelete('room', room.roomId, room.roomName)"
            />
          </div>
        </div>

        <!-- Pagination Controls -->
        <div v-if="maxPageRooms > 1" class="row justify-center q-mt-lg">
          <q-pagination
            v-model="pageRooms"
            :max="maxPageRooms"
            :max-pages="5"
            direction-links
            boundary-links
            color="primary"
            active-color="primary"
            active-text-color="white"
          />
        </div>
      </div>

      <!-- 3. ห้องย่อย (SubRooms) View -->
      <div v-else-if="activeTab === 'subRooms'">
        <div v-if="filteredSubRooms.length === 0" class="text-center q-py-xl text-grey-6">
          <q-icon name="sensor_door" size="64px" class="q-mb-md" />
          <div>{{ t('adminManage.masterData.noSubRoomsFound') }}</div>
        </div>

        <div v-else class="row q-col-gutter-md">
          <div
            v-for="subRoom in paginatedSubRooms"
            :key="subRoom.subRoomId"
            class="col-12 col-sm-6 col-md-4"
          >
            <AdminMasterDataCard
              class="theme-subrooms"
              :title="subRoom.roomName"
              :subtitle="subRoom.roomNameEn"
              :id="subRoom.subRoomId"
              @open="openSubRoomModal(subRoom)"
              @edit="openSubRoomModal(subRoom)"
              @delete="confirmDelete('subRoom', subRoom.subRoomId, subRoom.roomName)"
            />
          </div>
        </div>

        <!-- Pagination Controls -->
        <div v-if="maxPageSubRooms > 1" class="row justify-center q-mt-lg">
          <q-pagination
            v-model="pageSubRooms"
            :max="maxPageSubRooms"
            :max-pages="5"
            direction-links
            boundary-links
            color="primary"
            active-color="primary"
            active-text-color="white"
          />
        </div>
      </div>

      <!-- 3.5 ชั้น (Floors) View -->
      <div v-else-if="activeTab === 'floors'">
        <div v-if="filteredFloors.length === 0" class="text-center q-py-xl text-grey-6">
          <q-icon name="layers" size="64px" class="q-mb-md" />
          <div>{{ t('adminManage.masterData.noFloorsFound') }}</div>
        </div>

        <div v-else class="row q-col-gutter-md">
          <div
            v-for="floor in paginatedFloors"
            :key="floor.floorId"
            class="col-12 col-sm-6 col-md-4"
          >
            <AdminMasterDataCard
              class="theme-floors"
              :title="floor.label"
              :subtitle="floor.labelEn"
              :id="floor.floorId"
              @open="openFloorModal(floor)"
              @edit="openFloorModal(floor)"
              @delete="confirmDelete('floor', floor.floorId, floor.label)"
            >
              <template v-if="floor.floorOrder !== undefined && floor.floorOrder !== null" #tags>
                <q-badge color="light-blue-1" text-color="light-blue-9" class="tag-badge">
                  {{ t('adminManage.masterData.floorOrderBadge', { order: floor.floorOrder }) }}
                </q-badge>
              </template>
            </AdminMasterDataCard>
          </div>
        </div>

        <!-- Pagination Controls -->
        <div v-if="maxPageFloors > 1" class="row justify-center q-mt-lg">
          <q-pagination
            v-model="pageFloors"
            :max="maxPageFloors"
            :max-pages="5"
            direction-links
            boundary-links
            color="primary"
            active-color="primary"
            active-text-color="white"
          />
        </div>
      </div>

      <!-- 4. ประเภทตำหนิย่อยทั้งหมด (Defect Sub-Categories) View -->
      <div v-else-if="activeTab === 'defectSubCategories'">
        <div v-if="filteredSubCategories.length === 0" class="text-center q-py-xl text-grey-6">
          <q-icon name="format_list_bulleted" size="64px" class="q-mb-md" />
          <div>{{ t('adminManage.masterData.noSubCategoriesFound') }}</div>
        </div>

        <div v-else class="row q-col-gutter-md">
          <div
            v-for="subCat in paginatedSubCategories"
            :key="subCat.subCategoryId"
            class="col-12 col-sm-6 col-md-4"
          >
            <AdminMasterDataCard
              class="theme-subcats"
              :title="subCat.name"
              :subtitle="subCat.nameEn"
              :id="subCat.subCategoryId"
              :badge="subCat.category?.name || getCategoryName(subCat.category?.categoryId) || '-'"
              badge-class="bg-deep-purple-1 text-deep-purple-9"
              @open="openSubCategoryModal(subCat)"
              @edit="openSubCategoryModal(subCat)"
              @delete="confirmDelete('subCategory', subCat.subCategoryId, subCat.name)"
            />
          </div>
        </div>

        <!-- Pagination Controls -->
        <div v-if="maxPageSubCategories > 1" class="row justify-center q-mt-lg">
          <q-pagination
            v-model="pageSubCategories"
            :max="maxPageSubCategories"
            :max-pages="5"
            direction-links
            boundary-links
            color="primary"
            active-color="primary"
            active-text-color="white"
          />
        </div>
      </div>

      <!-- 5. หัวข้อและตัวเลือกสรุปรายงาน (Summary Templates & Options) View -->
      <div v-else-if="activeTab === 'summaryTemplates'">
        <div v-if="filteredSummaryTemplates.length === 0" class="text-center q-py-xl text-grey-6">
          <q-icon name="fact_check" size="64px" class="q-mb-md" />
          <div>{{ t('adminManage.masterData.noSummaryTemplatesFound') }}</div>
        </div>

        <div v-else class="row q-col-gutter-md">
          <div
            v-for="tpl in paginatedSummaryTemplates"
            :key="tpl.templateId"
            class="col-12 col-sm-6 col-md-4"
          >
            <AdminMasterDataCard
              class="theme-summary"
              :class="{ 'summary-card--inactive': tpl.isActive === false }"
              :title="tpl.label"
              :subtitle="tpl.labelEn"
              :id="tpl.templateId"
              :badge="tpl.category"
              badge-class="bg-green-1 text-green-9"
              @open="openSummaryTemplateDrillDown(tpl)"
              @edit="openSummaryTemplateModal(tpl)"
              @delete="confirmDelete('summaryTemplate', tpl.templateId, tpl.label)"
            >
              <template #tags>
                <div class="row items-center q-gutter-xs">
                  <q-badge color="green-1" text-color="green-9" class="tag-badge">
                    <q-icon name="checklist" size="14px" class="q-mr-xs" />
                    {{ t('adminManage.masterData.summaryOptionsCount', { count: tpl.options?.length ?? 0 }) }}
                  </q-badge>
                  <q-badge
                    v-if="tpl.sortOrder !== undefined && tpl.sortOrder !== null && tpl.sortOrder > 0"
                    color="light-blue-1"
                    text-color="light-blue-9"
                    class="tag-badge"
                  >
                    {{ t('adminManage.masterData.summarySortOrderBadge', { order: tpl.sortOrder }) }}
                  </q-badge>
                  <q-badge
                    v-if="tpl.isActive === false"
                    color="grey-3"
                    text-color="grey-8"
                    class="tag-badge"
                  >
                    <q-icon name="visibility_off" size="13px" class="q-mr-xs" />
                    {{ t('adminManage.masterData.summaryStatusInactive') }}
                  </q-badge>
                  <q-badge
                    v-else-if="getActiveSummaryOptionsCount(tpl) === 0"
                    color="orange-1"
                    text-color="orange-9"
                    class="tag-badge"
                  >
                    <q-icon name="warning_amber" size="13px" class="q-mr-xs" />
                    {{ t('adminManage.masterData.summaryNoActiveOptionsWarn') }}
                  </q-badge>
                </div>
              </template>
              <template #action>
                <div class="row items-center no-wrap q-gutter-x-xs">
                  <q-btn
                    flat
                    round
                    dense
                    size="sm"
                    :color="tpl.isActive === false ? 'grey-6' : 'positive'"
                    :icon="tpl.isActive === false ? 'visibility_off' : 'visibility'"
                    :disable="saving"
                    @click.stop="toggleSummaryTemplateActive(tpl)"
                  >
                    <q-tooltip>
                      {{
                        tpl.isActive === false
                          ? t('adminManage.masterData.summaryToggleActiveOn')
                          : t('adminManage.masterData.summaryToggleActiveOff')
                      }}
                    </q-tooltip>
                  </q-btn>
                  <div class="row items-center tone-text text-weight-bold text-caption">
                    {{ t('adminManage.masterData.tapToManageOptions') }}
                    <q-icon name="chevron_right" size="20px" />
                  </div>
                </div>
              </template>
            </AdminMasterDataCard>
          </div>
        </div>

        <!-- Pagination Controls -->
        <div v-if="maxPageSummaryTemplates > 1" class="row justify-center q-mt-lg">
          <q-pagination
            v-model="pageSummaryTemplates"
            :max="maxPageSummaryTemplates"
            :max-pages="5"
            direction-links
            boundary-links
            color="primary"
            active-color="primary"
            active-text-color="white"
          />
        </div>
      </div>
    </div>

    <!-- Category Drill-Down Dialog (ดูตำหนิในหมวดงานนี้ + เพิ่มตำหนิ Inline ในตัว) -->
    <q-dialog v-model="showCategoryDrillDownDialog">
      <q-card class="drill-dialog-card">
        <!-- Header -->
        <q-card-section class="drill-dialog-header row items-center no-wrap">
          <div class="drill-dialog-header-icon">
            <q-icon name="folder" size="24px" />
          </div>
          <div class="col q-ml-md" style="min-width: 0">
            <div class="drill-dialog-title text-weight-bold text-dark ellipsis">
              {{ selectedCategoryForDrillDown?.name }}
            </div>
            <div class="text-caption text-grey-7">
              {{ t('adminManage.masterData.drillDownSubtitle', { count: categoryDrillDownItems.length }) }}
            </div>
          </div>
          <q-btn icon="close" flat round dense class="drill-dialog-close-btn" v-close-popup />
        </q-card-section>
        <q-separator />

        <q-card-section class="drill-dialog-body">
        <!-- Inline Add Sub-Category Form inside Dialog -->
        <q-card flat class="bg-blue-1 rounded-borders q-pa-md q-mb-md">
          <div class="text-subtitle2 text-weight-bold text-primary q-mb-xs row items-center">
            <q-icon name="add_circle" class="q-mr-xs" />
            {{ t('adminManage.masterData.inlineFormTitle') }}
          </div>
          <q-form
            ref="inlineSubCategoryFormRef"
            class="row q-col-gutter-sm items-center"
            @submit="handleInlineAddSubCategory"
          >
            <div class="col-12 col-sm-10">
              <AdminMasterDataBilingualField
                v-model:th="inlineSubCategoryForm.name"
                v-model:en="inlineSubCategoryForm.nameEn"
                :th-placeholder="t('adminManage.masterData.inlineFormNameTh')"
                :en-placeholder="t('adminManage.masterData.inlineFormNameEn')"
                :th-required-message="t('adminManage.masterData.subCategoryNameRequired')"
                horizontal
                dense
                bg-color="white"
              />
            </div>
            <div class="col-12 col-sm-2 text-right">
              <q-btn
                type="submit"
                color="primary"
                icon="add"
                :label="t('adminManage.masterData.inlineFormAdd')"
                unelevated
                class="full-width text-weight-bold"
                :loading="saving"
              />
            </div>
          </q-form>
        </q-card>

        <!-- Sub-Categories Scrollable List -->
        <div>
          <div v-if="categoryDrillDownItems.length === 0" class="text-center q-py-lg text-grey-6">
            <q-icon name="info" size="48px" class="q-mb-xs" />
            <div>{{ t('adminManage.masterData.noSubDefectsInCat') }}</div>
          </div>

          <q-list v-else separator rounded>
            <q-item v-for="item in categoryDrillDownItems" :key="item.subCategoryId" class="q-py-sm">
              <q-item-section avatar>
                <q-icon name="report_problem" color="orange-8" size="24px" />
              </q-item-section>
              <q-item-section>
                <q-item-label class="text-weight-bold text-dark">{{ item.name }}</q-item-label>
                <q-item-label caption>{{ item.nameEn || '-' }}</q-item-label>
              </q-item-section>
              <q-item-section side>
                <div class="row items-center">
                  <q-btn flat round dense color="blue" icon="edit" @click="openSubCategoryModal(item)" />
                  <q-btn flat round dense color="negative" icon="delete" @click="confirmDelete('subCategory', item.subCategoryId, item.name)" />
                </div>
              </q-item-section>
            </q-item>
          </q-list>
        </div>
        </q-card-section>
      </q-card>
    </q-dialog>

    <!-- Standard Creation/Edit Dialogs -->

    <!-- Dialog 1: Room Dialog -->
    <AdminMasterDataFormDialog
      v-model="showRoomModal"
      form-id="room-form"
      icon="meeting_room"
      :is-editing="isEdit"
      :saving="saving"
      :title="isEdit ? t('adminManage.masterData.editRoomTitle') : t('adminManage.masterData.addRoomTitle')"
      @submit="saveRoom"
    >
      <AdminMasterDataBilingualField
        v-model:th="roomForm.roomName"
        v-model:en="roomForm.roomNameEn"
        :th-label="t('adminManage.masterData.roomNameThLabel')"
        :en-label="t('adminManage.masterData.roomNameEnLabel')"
        :th-required-message="t('adminManage.masterData.roomNameRequired')"
        dense
        filled
      />
    </AdminMasterDataFormDialog>

    <!-- Dialog 2: SubRoom Dialog -->
    <AdminMasterDataFormDialog
      v-model="showSubRoomModal"
      form-id="sub-room-form"
      icon="sensor_door"
      :is-editing="isEdit"
      :saving="saving"
      :title="isEdit ? t('adminManage.masterData.editSubRoomTitle') : t('adminManage.masterData.addSubRoomTitle')"
      @submit="saveSubRoom"
    >
      <AdminMasterDataBilingualField
        v-model:th="subRoomForm.roomName"
        v-model:en="subRoomForm.roomNameEn"
        :th-label="t('adminManage.masterData.subRoomNameThLabel')"
        :en-label="t('adminManage.masterData.subRoomNameEnLabel')"
        :th-required-message="t('adminManage.masterData.subRoomNameRequired')"
        dense
        filled
      />
    </AdminMasterDataFormDialog>

    <!-- Dialog 3: Category Dialog -->
    <AdminMasterDataFormDialog
      v-model="showCategoryModal"
      form-id="category-form"
      icon="folder"
      :is-editing="isEdit"
      :saving="saving"
      :title="isEdit ? t('adminManage.masterData.editCategoryTitle') : t('adminManage.masterData.addCategoryTitle')"
      @submit="saveCategory"
    >
      <AdminMasterDataBilingualField
        v-model:th="categoryForm.name"
        v-model:en="categoryForm.nameEn"
        :th-label="t('adminManage.masterData.categoryNameThLabel')"
        :en-label="t('adminManage.masterData.categoryNameEnLabel')"
        :th-required-message="t('adminManage.masterData.categoryNameRequired')"
        dense
        filled
      />
    </AdminMasterDataFormDialog>

    <!-- Dialog 4: SubCategory Dialog -->
    <AdminMasterDataFormDialog
      v-model="showSubCategoryModal"
      form-id="sub-category-form"
      icon="report_problem"
      :is-editing="isEdit"
      :saving="saving"
      :title="isEdit ? t('adminManage.masterData.editSubCategoryTitle') : t('adminManage.masterData.addSubCategoryTitle')"
      @submit="saveSubCategory"
    >
      <div>
        <div class="dialog-field-label">{{ t('adminManage.masterData.parentCategoryLabel') }}</div>
        <q-select
          v-model="subCategoryForm.categoryId"
          :options="categoryOptions"
          option-label="label"
          option-value="value"
          emit-value
          map-options
          outlined
          dense
          filled
          hide-bottom-space
          :rules="[(val) => !!val || t('adminManage.masterData.parentCategoryRequired')]"
        />
      </div>
      <AdminMasterDataBilingualField
        v-model:th="subCategoryForm.name"
        v-model:en="subCategoryForm.nameEn"
        :th-label="t('adminManage.masterData.subCategoryNameThLabel')"
        :en-label="t('adminManage.masterData.subCategoryNameEnLabel')"
        :th-required-message="t('adminManage.masterData.subCategoryNameRequired')"
        dense
        filled
      />
    </AdminMasterDataFormDialog>

    <!-- Dialog 5: Floor Dialog -->
    <AdminMasterDataFormDialog
      v-model="showFloorModal"
      form-id="floor-form"
      icon="layers"
      :is-editing="isEdit"
      :saving="saving"
      :title="isEdit ? t('adminManage.masterData.editFloorTitle') : t('adminManage.masterData.addFloorTitle')"
      @submit="saveFloor"
    >
      <AdminMasterDataBilingualField
        v-model:th="floorForm.label"
        v-model:en="floorForm.labelEn"
        :th-label="t('adminManage.masterData.floorLabelThLabel')"
        :en-label="t('adminManage.masterData.floorLabelEnLabel')"
        :th-required-message="t('adminManage.masterData.floorLabelRequired')"
        dense
        filled
      />
      <div>
        <div class="dialog-field-label">{{ t('adminManage.masterData.floorOrderLabel') }}</div>
        <q-input
          v-model.number="floorForm.floorOrder"
          type="number"
          dense
          filled
          :hint="t('adminManage.masterData.floorOrderHint')"
        />
      </div>
    </AdminMasterDataFormDialog>

    <!-- Summary Template Drill-Down Dialog (ดู/เพิ่ม/แก้ไข/ลบ ตัวเลือกสรุปรายงานในหัวข้อนี้) -->
    <q-dialog v-model="showSummaryDrillDownDialog">
      <q-card class="drill-dialog-card">
        <q-card-section class="drill-dialog-header row items-center no-wrap">
          <div class="drill-dialog-header-icon">
            <q-icon name="fact_check" size="24px" />
          </div>
          <div class="col q-ml-md" style="min-width: 0">
            <div class="drill-dialog-title text-weight-bold text-dark ellipsis">
              {{ selectedSummaryTemplateForDrillDown?.label }}
            </div>
            <div class="text-caption text-grey-7">
              {{
                t('adminManage.masterData.summaryDrillDownSubtitle', {
                  category: selectedSummaryTemplateForDrillDown?.category || '-',
                  count: selectedSummaryTemplateForDrillDown?.options?.length ?? 0,
                })
              }}
            </div>
          </div>
          <q-btn icon="close" flat round dense class="drill-dialog-close-btn" v-close-popup />
        </q-card-section>
        <q-separator />

        <q-card-section class="drill-dialog-body summary-drill-body">
          <!-- Inline Add Summary Option Form (สไตล์เดียวกับ AdminMasterDataFormDialog) -->
          <div class="summary-inline-card q-mb-md">
            <div class="row items-center q-mb-md">
              <q-icon name="add_circle" color="primary" size="20px" class="q-mr-xs" />
              <span class="text-subtitle2 text-weight-bold text-dark">
                {{ t('adminManage.masterData.summaryInlineFormTitle') }}
              </span>
            </div>
            <q-form
              ref="inlineSummaryOptionFormRef"
              class="q-gutter-y-md"
              @submit="handleInlineAddSummaryOption"
            >
              <div>
                <div class="dialog-field-label">
                  {{ t('adminManage.masterData.summaryOptionGroupLabel') }}
                </div>
                <div class="row q-gutter-xs">
                  <q-chip
                    v-for="opt in drillDownGroupSelectOptions"
                    :key="opt.value"
                    clickable
                    dense
                    :color="inlineSummaryOptionForm.groupMode === opt.value ? 'primary' : 'grey-2'"
                    :text-color="inlineSummaryOptionForm.groupMode === opt.value ? 'white' : 'grey-9'"
                    class="summary-group-chip"
                    @click="inlineSummaryOptionForm.groupMode = opt.value"
                  >
                    {{ opt.label }}
                  </q-chip>
                </div>
              </div>

              <template v-if="inlineSummaryOptionForm.groupMode === NEW_SUMMARY_GROUP_KEY">
                <AdminMasterDataBilingualField
                  v-model:th="inlineSummaryOptionForm.newGroup"
                  v-model:en="inlineSummaryOptionForm.newGroupEn"
                  :th-label="t('adminManage.masterData.summaryOptionGroupThLabel')"
                  :en-label="t('adminManage.masterData.summaryOptionGroupEnLabel')"
                  :th-required-message="t('adminManage.masterData.summaryOptionGroupRequired')"
                  dense
                  filled
                />
                <div>
                  <div class="dialog-field-label">
                    {{ t('adminManage.masterData.summaryOptionTypeLabel') }}
                  </div>
                  <q-btn-toggle
                    v-model="inlineSummaryOptionForm.newType"
                    unelevated
                    spread
                    no-caps
                    toggle-color="primary"
                    color="grey-2"
                    text-color="grey-8"
                    class="summary-type-toggle"
                    :options="[
                      { label: t('adminManage.masterData.summaryOptionTypeRadio'), value: 'radio' },
                      { label: t('adminManage.masterData.summaryOptionTypeCheckbox'), value: 'checkbox' },
                    ]"
                  />
                </div>
              </template>

              <AdminMasterDataBilingualField
                v-model:th="inlineSummaryOptionForm.value"
                v-model:en="inlineSummaryOptionForm.valueEn"
                :th-label="t('adminManage.masterData.summaryOptionValueThLabel')"
                :en-label="t('adminManage.masterData.summaryOptionValueEnLabel')"
                :th-required-message="t('adminManage.masterData.summaryOptionValueRequired')"
                dense
                filled
              />

              <q-btn
                type="submit"
                color="primary"
                icon="add"
                :label="t('adminManage.masterData.inlineFormAdd')"
                unelevated
                no-caps
                class="full-width summary-inline-submit-btn"
                :loading="saving"
              />
            </q-form>
          </div>

          <!-- Grouped Summary Options List -->
          <div v-if="drillDownSummaryOptionGroups.length === 0" class="text-center q-py-lg text-grey-6">
            <q-icon name="info" size="48px" class="q-mb-xs" />
            <div>{{ t('adminManage.masterData.noSummaryOptionsInTemplate') }}</div>
          </div>

          <div v-else class="q-gutter-y-md">
            <div
              v-for="grp in drillDownSummaryOptionGroups"
              :key="grp.key"
              class="summary-option-group-box"
            >
              <div class="summary-option-group-head row items-center justify-between no-wrap">
                <div class="row items-center q-gutter-x-xs ellipsis">
                  <span class="text-body2 text-weight-bold text-dark">
                    {{ grp.group || t('adminManage.masterData.summaryGeneralGroup') }}
                  </span>
                  <span v-if="grp.groupEn" class="text-caption text-grey-6">({{ grp.groupEn }})</span>
                </div>
                <q-badge
                  :color="grp.type === 'checkbox' ? 'teal-1' : 'blue-1'"
                  :text-color="grp.type === 'checkbox' ? 'teal-9' : 'primary'"
                  class="summary-type-pill"
                >
                  {{
                    grp.type === 'checkbox'
                      ? t('adminManage.masterData.summaryOptionTypeShortCheckbox')
                      : t('adminManage.masterData.summaryOptionTypeShortRadio')
                  }}
                </q-badge>
              </div>

              <q-list separator>
                <q-item
                  v-for="(opt, optIndex) in grp.options"
                  :key="opt.optionId"
                  class="summary-option-row"
                  :class="{ 'summary-option-row--inactive': opt.isActive === false }"
                >
                  <q-item-section avatar class="summary-option-avatar">
                    <q-icon
                      :name="opt.type === 'checkbox' ? 'check_box_outline_blank' : 'radio_button_unchecked'"
                      :color="opt.isActive === false ? 'grey-5' : 'primary'"
                      size="20px"
                    />
                  </q-item-section>
                  <q-item-section>
                    <q-item-label class="text-weight-bold text-dark row items-center q-gutter-x-xs">
                      <span>{{ opt.value }}</span>
                      <q-badge
                        v-if="opt.isActive === false"
                        color="grey-3"
                        text-color="grey-8"
                        class="text-caption"
                      >
                        {{ t('adminManage.masterData.summaryStatusInactive') }}
                      </q-badge>
                    </q-item-label>
                    <q-item-label caption class="text-grey-7">{{ opt.valueEn || '-' }}</q-item-label>
                  </q-item-section>
                  <q-item-section side>
                    <div class="row items-center no-wrap q-gutter-x-xs">
                      <q-btn
                        v-if="grp.options.length > 1"
                        flat
                        round
                        dense
                        color="grey-7"
                        icon="arrow_upward"
                        size="sm"
                        :disable="optIndex === 0 || reorderingOptions || saving"
                        :aria-label="t('adminManage.masterData.summaryMoveUp')"
                        @click="moveSummaryOption(grp.options, optIndex, -1)"
                      >
                        <q-tooltip>{{ t('adminManage.masterData.summaryMoveUp') }}</q-tooltip>
                      </q-btn>
                      <q-btn
                        v-if="grp.options.length > 1"
                        flat
                        round
                        dense
                        color="grey-7"
                        icon="arrow_downward"
                        size="sm"
                        :disable="optIndex === grp.options.length - 1 || reorderingOptions || saving"
                        :aria-label="t('adminManage.masterData.summaryMoveDown')"
                        @click="moveSummaryOption(grp.options, optIndex, 1)"
                      >
                        <q-tooltip>{{ t('adminManage.masterData.summaryMoveDown') }}</q-tooltip>
                      </q-btn>
                      <q-btn
                        flat
                        round
                        dense
                        :color="opt.isActive === false ? 'grey-6' : 'positive'"
                        :icon="opt.isActive === false ? 'visibility_off' : 'visibility'"
                        size="sm"
                        :disable="saving || reorderingOptions"
                        @click="toggleSummaryOptionActive(opt)"
                      >
                        <q-tooltip>
                          {{
                            opt.isActive === false
                              ? t('adminManage.masterData.summaryToggleActiveOn')
                              : t('adminManage.masterData.summaryToggleActiveOff')
                          }}
                        </q-tooltip>
                      </q-btn>
                      <q-btn
                        flat
                        round
                        dense
                        color="primary"
                        icon="edit"
                        size="sm"
                        @click="openSummaryOptionModal(opt)"
                      />
                      <q-btn
                        flat
                        round
                        dense
                        color="negative"
                        icon="delete"
                        size="sm"
                        @click="confirmDelete('summaryOption', opt.optionId, opt.value)"
                      />
                    </div>
                  </q-item-section>
                </q-item>
              </q-list>
            </div>
          </div>
        </q-card-section>
      </q-card>
    </q-dialog>

    <!-- Dialog 6: Summary Template Dialog (เพิ่ม/แก้ไขหัวข้อสรุปรายงาน) -->
    <AdminMasterDataFormDialog
      v-model="showSummaryTemplateModal"
      form-id="summary-template-form"
      icon="fact_check"
      :is-editing="isEdit"
      :saving="saving"
      :title="
        isEdit
          ? t('adminManage.masterData.editSummaryTemplateTitle')
          : t('adminManage.masterData.addSummaryTemplateTitle')
      "
      @submit="saveSummaryTemplate"
    >
      <div v-if="existingSummaryCategories.length > 0">
        <div class="dialog-field-label">{{ t('adminManage.masterData.summaryCategoryQuickPick') }}</div>
        <div class="row q-gutter-xs">
          <q-chip
            v-for="cat in existingSummaryCategories"
            :key="cat.category"
            clickable
            dense
            :color="summaryTemplateForm.category === cat.category ? 'primary' : 'grey-2'"
            :text-color="summaryTemplateForm.category === cat.category ? 'white' : 'grey-9'"
            @click="pickSummaryCategory(cat)"
          >
            {{ cat.category }}
          </q-chip>
        </div>
      </div>

      <AdminMasterDataBilingualField
        v-model:th="summaryTemplateForm.category"
        v-model:en="summaryTemplateForm.categoryEn"
        :th-label="t('adminManage.masterData.summaryCategoryThLabel')"
        :en-label="t('adminManage.masterData.summaryCategoryEnLabel')"
        :th-required-message="t('adminManage.masterData.summaryCategoryRequired')"
        dense
        filled
      />

      <AdminMasterDataBilingualField
        v-model:th="summaryTemplateForm.label"
        v-model:en="summaryTemplateForm.labelEn"
        :th-label="t('adminManage.masterData.summaryLabelThLabel')"
        :en-label="t('adminManage.masterData.summaryLabelEnLabel')"
        :th-required-message="t('adminManage.masterData.summaryLabelRequired')"
        dense
        filled
      />

      <div>
        <div class="dialog-field-label">{{ t('adminManage.masterData.summarySortOrderLabel') }}</div>
        <q-input
          v-model.number="summaryTemplateForm.sortOrder"
          type="number"
          min="0"
          dense
          filled
          :hint="t('adminManage.masterData.summarySortOrderHint')"
        />
      </div>

      <q-toggle
        v-model="summaryTemplateForm.isActive"
        color="positive"
        :label="t('adminManage.masterData.summaryActiveToggleLabel')"
      />
    </AdminMasterDataFormDialog>

    <!-- Dialog 7: Edit Summary Option Dialog (แก้ไขตัวเลือกสรุปรายงาน) -->
    <AdminMasterDataFormDialog
      v-model="showSummaryOptionModal"
      form-id="summary-option-form"
      icon="checklist"
      :is-editing="true"
      :saving="saving"
      :title="t('adminManage.masterData.editSummaryOptionTitle')"
      @submit="saveSummaryOption"
    >
      <AdminMasterDataBilingualField
        v-model:th="summaryOptionForm.value"
        v-model:en="summaryOptionForm.valueEn"
        :th-label="t('adminManage.masterData.summaryOptionValueThLabel')"
        :en-label="t('adminManage.masterData.summaryOptionValueEnLabel')"
        :th-required-message="t('adminManage.masterData.summaryOptionValueRequired')"
        dense
        filled
      />

      <AdminMasterDataBilingualField
        v-model:th="summaryOptionForm.group"
        v-model:en="summaryOptionForm.groupEn"
        :th-label="t('adminManage.masterData.summaryOptionGroupThLabel')"
        :en-label="t('adminManage.masterData.summaryOptionGroupEnLabel')"
        :th-required-message="t('adminManage.masterData.summaryOptionGroupRequired')"
        dense
        filled
      />

      <div>
        <div class="dialog-field-label">{{ t('adminManage.masterData.summaryOptionTypeLabel') }}</div>
        <q-btn-toggle
          v-model="summaryOptionForm.type"
          unelevated
          spread
          no-caps
          toggle-color="primary"
          color="grey-2"
          text-color="grey-8"
          class="rounded-borders"
          :options="[
            { label: t('adminManage.masterData.summaryOptionTypeRadio'), value: 'radio' },
            { label: t('adminManage.masterData.summaryOptionTypeCheckbox'), value: 'checkbox' },
          ]"
        />
        <div class="text-caption text-grey-6 q-mt-xs">
          {{ t('adminManage.masterData.summaryOptionGroupSyncHint') }}
        </div>
      </div>

      <div>
        <div class="dialog-field-label">{{ t('adminManage.masterData.summarySortOrderLabel') }}</div>
        <q-input
          v-model.number="summaryOptionForm.sortOrder"
          type="number"
          min="0"
          dense
          filled
          :hint="t('adminManage.masterData.summarySortOrderHint')"
        />
      </div>

      <q-toggle
        v-model="summaryOptionForm.isActive"
        color="positive"
        :label="t('adminManage.masterData.summaryActiveToggleLabel')"
      />
    </AdminMasterDataFormDialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onActivated, ref, watch } from 'vue';
import { useQuasar, type QForm } from 'quasar';
import { useI18n } from 'vue-i18n';
import IconBounceSpinner from 'src/components/IconBounceSpinner.vue';
import AdminMasterDataCard from 'src/components/AdminMasterDataCard.vue';
import AdminMasterDataFormDialog from 'src/components/AdminMasterDataFormDialog.vue';
import AdminMasterDataBilingualField from 'src/components/AdminMasterDataBilingualField.vue';
import { sortSummaryOptions } from 'src/utils/summaryOptionSort';
import { useMasterDataStore } from 'src/stores/useMasterData';
import type {
  Room,
  SubRoom,
  DefectCategory,
  DefectSubCategory,
  Floor,
  SummaryTemplateMaster,
  SummaryTemplateOptionMaster,
} from 'src/types/master-data';

const { t, locale } = useI18n({ useScope: 'global' });
const $q = useQuasar();
const store = useMasterDataStore();

type TabType =
  | 'defectCategories'
  | 'rooms'
  | 'subRooms'
  | 'floors'
  | 'defectSubCategories'
  | 'summaryTemplates';

const NEW_SUMMARY_GROUP_KEY = '__new__';

const activeTab = ref<TabType>('defectCategories');
const searchQuery = ref('');
const selectedCategoryFilter = ref<number | 'ALL'>('ALL');
const selectedSummaryCategoryFilter = ref<string>('ALL');
const selectedSummaryStatusFilter = ref<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
const saving = ref(false);
const reorderingOptions = ref(false);
// store ยังมีข้อมูลค้างจากรอบก่อน → ไม่ต้องบังด้วย spinner โหลดใหม่เบื้องหลังเอา
const initialLoading = ref(store.rooms.length === 0 && store.defectCategories.length === 0);
const isEdit = ref(false);
const editId = ref<number | null>(null);

// Pagination States
const itemsPerPage = 25;
const pageCategories = ref(1);
const pageRooms = ref(1);
const pageSubRooms = ref(1);
const pageFloors = ref(1);
const pageSubCategories = ref(1);
const pageSummaryTemplates = ref(1);

// Drill-down dialog state
const showCategoryDrillDownDialog = ref(false);
const selectedCategoryForDrillDown = ref<DefectCategory | null>(null);
const inlineSubCategoryFormRef = ref<QForm | null>(null);
const inlineSubCategoryForm = ref({ name: '', nameEn: '' });

// Summary Template Drill-Down & Option states
const showSummaryDrillDownDialog = ref(false);
const selectedSummaryTemplateId = ref<number | null>(null);
const inlineSummaryOptionFormRef = ref<QForm | null>(null);
const inlineSummaryOptionForm = ref<{
  groupMode: string;
  newGroup: string;
  newGroupEn: string;
  newType: 'radio' | 'checkbox';
  value: string;
  valueEn: string;
}>({
  groupMode: NEW_SUMMARY_GROUP_KEY,
  newGroup: '',
  newGroupEn: '',
  newType: 'radio',
  value: '',
  valueEn: '',
});

// Standard Modals
const showRoomModal = ref(false);
const showSubRoomModal = ref(false);
const showCategoryModal = ref(false);
const showSubCategoryModal = ref(false);
const showFloorModal = ref(false);
const showSummaryTemplateModal = ref(false);
const showSummaryOptionModal = ref(false);

// Forms
const roomForm = ref({ roomName: '', roomNameEn: '' });
const subRoomForm = ref({ roomName: '', roomNameEn: '' });
const floorForm = ref<{ label: string; labelEn: string; floorOrder?: number }>({
  label: '',
  labelEn: '',
  floorOrder: 0,
});
const categoryForm = ref({ name: '', nameEn: '' });
const subCategoryForm = ref({ name: '', nameEn: '', categoryId: null as number | null });
const summaryTemplateForm = ref({
  category: '',
  categoryEn: '',
  label: '',
  labelEn: '',
  isActive: true,
  sortOrder: 0,
});
const summaryOptionEditId = ref<number | null>(null);
const summaryOptionForm = ref<{
  value: string;
  valueEn: string;
  group: string;
  groupEn: string;
  type: 'radio' | 'checkbox';
  isActive: boolean;
  sortOrder: number;
}>({
  value: '',
  valueEn: '',
  group: '',
  groupEn: '',
  type: 'radio',
  isActive: true,
  sortOrder: 0,
});

onMounted(async () => {
  try {
    await store.fetchAll();
  } finally {
    initialLoading.value = false;
  }
});

// อยู่ใน <keep-alive> ของ AdminScreen: onActivated ยิงทุกครั้งที่สลับแท็บกลับมา รวมถึงครั้งแรกหลัง mount
// (ซึ่ง onMounted โหลดไปแล้ว) จึงข้ามครั้งแรก ครั้งถัดไปรีเฟรชเบื้องหลังเงียบๆ (ข้อมูลเดิมยังโชว์อยู่)
let firstActivation = true;
onActivated(() => {
  if (firstActivation) {
    firstActivation = false;
    return;
  }
  void store.fetchAll();
});

// Reset pagination pages on search or tab change
watch(
  [
    searchQuery,
    activeTab,
    selectedCategoryFilter,
    selectedSummaryCategoryFilter,
    selectedSummaryStatusFilter,
  ],
  () => {
    pageCategories.value = 1;
    pageRooms.value = 1;
    pageSubRooms.value = 1;
    pageFloors.value = 1;
    pageSubCategories.value = 1;
    pageSummaryTemplates.value = 1;
  },
);

const existingSummaryCategories = computed(() => {
  const seen = new Map<string, { category: string; categoryEn: string }>();
  for (const tpl of store.summaryTemplates) {
    if (!seen.has(tpl.category)) {
      seen.set(tpl.category, {
        category: tpl.category,
        categoryEn: tpl.categoryEn || '',
      });
    }
  }
  return Array.from(seen.values());
});

const summaryStatusFilterOptions = computed(() => {
  void locale.value;
  return [
    { label: t('adminManage.masterData.summaryStatusAll'), value: 'ALL' as const },
    { label: t('adminManage.masterData.summaryStatusActive'), value: 'ACTIVE' as const },
    { label: t('adminManage.masterData.summaryStatusInactive'), value: 'INACTIVE' as const },
  ];
});

const activeSummaryFilterCount = computed(() => {
  let count = 0;
  if (selectedSummaryCategoryFilter.value !== 'ALL') count += 1;
  if (selectedSummaryStatusFilter.value !== 'ALL') count += 1;
  return count;
});

const summaryCategoryOptionsWithAll = computed(() => {
  void locale.value;
  return [
    { label: t('adminManage.masterData.allSummaryCategories'), value: 'ALL' },
    ...existingSummaryCategories.value.map((c) => ({
      label: c.category + (c.categoryEn ? ` (${c.categoryEn})` : ''),
      value: c.category,
    })),
  ];
});

const categoryOptions = computed(() => {
  return store.defectCategories.map((cat) => ({
    label: cat.name + (cat.nameEn ? ` (${cat.nameEn})` : ''),
    value: cat.categoryId,
  }));
});

const categoryOptionsWithAll = computed(() => {
  void locale.value;
  return [
    { label: t('adminManage.masterData.allCategories'), value: 'ALL' as const },
    ...categoryOptions.value,
  ];
});

// Filtered Lists
const filteredCategories = computed(() => {
  if (!searchQuery.value) return store.defectCategories;
  const q = searchQuery.value.toLowerCase();
  return store.defectCategories.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      (c.nameEn && c.nameEn.toLowerCase().includes(q))
  );
});

const filteredRooms = computed(() => {
  if (!searchQuery.value) return store.rooms;
  const q = searchQuery.value.toLowerCase();
  return store.rooms.filter(
    (r) =>
      r.roomName.toLowerCase().includes(q) ||
      (r.roomNameEn && r.roomNameEn.toLowerCase().includes(q))
  );
});

const filteredSubRooms = computed(() => {
  if (!searchQuery.value) return store.subRooms;
  const q = searchQuery.value.toLowerCase();
  return store.subRooms.filter(
    (sr) =>
      sr.roomName.toLowerCase().includes(q) ||
      (sr.roomNameEn && sr.roomNameEn.toLowerCase().includes(q))
  );
});

const filteredFloors = computed(() => {
  if (!searchQuery.value) return store.floors;
  const q = searchQuery.value.toLowerCase();
  return store.floors.filter(
    (f) =>
      f.label.toLowerCase().includes(q) ||
      (f.labelEn && f.labelEn.toLowerCase().includes(q))
  );
});

const filteredSubCategories = computed(() => {
  let list = store.defectSubCategories;

  if (selectedCategoryFilter.value !== 'ALL') {
    list = list.filter(
      (sc) => sc.category?.categoryId === selectedCategoryFilter.value
    );
  }

  if (searchQuery.value) {
    const q = searchQuery.value.toLowerCase();
    list = list.filter(
      (sc) =>
        sc.name.toLowerCase().includes(q) ||
        (sc.nameEn && sc.nameEn.toLowerCase().includes(q)) ||
        (sc.category?.name && sc.category.name.toLowerCase().includes(q))
    );
  }

  return list;
});

// Paginated Lists & Max Pages
const maxPageCategories = computed(() => Math.ceil(filteredCategories.value.length / itemsPerPage) || 1);
const paginatedCategories = computed(() => {
  const start = (pageCategories.value - 1) * itemsPerPage;
  return filteredCategories.value.slice(start, start + itemsPerPage);
});

const maxPageRooms = computed(() => Math.ceil(filteredRooms.value.length / itemsPerPage) || 1);
const paginatedRooms = computed(() => {
  const start = (pageRooms.value - 1) * itemsPerPage;
  return filteredRooms.value.slice(start, start + itemsPerPage);
});

const maxPageSubRooms = computed(() => Math.ceil(filteredSubRooms.value.length / itemsPerPage) || 1);
const paginatedSubRooms = computed(() => {
  const start = (pageSubRooms.value - 1) * itemsPerPage;
  return filteredSubRooms.value.slice(start, start + itemsPerPage);
});

const maxPageFloors = computed(() => Math.ceil(filteredFloors.value.length / itemsPerPage) || 1);
const paginatedFloors = computed(() => {
  const start = (pageFloors.value - 1) * itemsPerPage;
  return filteredFloors.value.slice(start, start + itemsPerPage);
});

const maxPageSubCategories = computed(() => Math.ceil(filteredSubCategories.value.length / itemsPerPage) || 1);
const paginatedSubCategories = computed(() => {
  const start = (pageSubCategories.value - 1) * itemsPerPage;
  return filteredSubCategories.value.slice(start, start + itemsPerPage);
});

const filteredSummaryTemplates = computed(() => {
  let list = store.summaryTemplates;

  if (selectedSummaryStatusFilter.value === 'ACTIVE') {
    list = list.filter((tpl) => tpl.isActive !== false);
  } else if (selectedSummaryStatusFilter.value === 'INACTIVE') {
    list = list.filter((tpl) => tpl.isActive === false);
  }

  if (selectedSummaryCategoryFilter.value !== 'ALL') {
    list = list.filter((tpl) => tpl.category === selectedSummaryCategoryFilter.value);
  }

  if (searchQuery.value) {
    const q = searchQuery.value.toLowerCase();
    list = list.filter(
      (tpl) =>
        tpl.label.toLowerCase().includes(q) ||
        (tpl.labelEn && tpl.labelEn.toLowerCase().includes(q)) ||
        tpl.category.toLowerCase().includes(q) ||
        (tpl.categoryEn && tpl.categoryEn.toLowerCase().includes(q)) ||
        (tpl.options ?? []).some(
          (o) =>
            o.value.toLowerCase().includes(q) ||
            (o.valueEn && o.valueEn.toLowerCase().includes(q)) ||
            (o.group && o.group.toLowerCase().includes(q)),
        ),
    );
  }

  return list;
});

const maxPageSummaryTemplates = computed(
  () => Math.ceil(filteredSummaryTemplates.value.length / itemsPerPage) || 1,
);
const paginatedSummaryTemplates = computed(() => {
  const start = (pageSummaryTemplates.value - 1) * itemsPerPage;
  return filteredSummaryTemplates.value.slice(start, start + itemsPerPage);
});

// Summary Template Drill-Down Computed
const selectedSummaryTemplateForDrillDown = computed<SummaryTemplateMaster | null>(() => {
  if (selectedSummaryTemplateId.value === null) return null;
  return (
    store.summaryTemplates.find((tpl) => tpl.templateId === selectedSummaryTemplateId.value) ?? null
  );
});

interface SummaryOptionGroupView {
  key: string;
  group: string;
  groupEn: string;
  type: 'radio' | 'checkbox';
  options: SummaryTemplateOptionMaster[];
}

const drillDownSummaryOptionGroups = computed<SummaryOptionGroupView[]>(() => {
  const tpl = selectedSummaryTemplateForDrillDown.value;
  if (!tpl) return [];

  const map = new Map<string, SummaryOptionGroupView>();
  for (const opt of sortSummaryOptions(tpl.options, tpl.label)) {
    const groupName = opt.group?.trim() || '';
    const key = groupName || '__general__';
    if (!map.has(key)) {
      map.set(key, {
        key,
        group: groupName,
        groupEn: opt.groupEn?.trim() || '',
        type: opt.type === 'checkbox' ? 'checkbox' : 'radio',
        options: [],
      });
    }
    map.get(key)!.options.push(opt);
  }
  return Array.from(map.values());
});

const drillDownGroupSelectOptions = computed(() => {
  void locale.value;
  const existing = drillDownSummaryOptionGroups.value.map((grp) => ({
    label: grp.group || t('adminManage.masterData.summaryGeneralGroup'),
    value: grp.key,
  }));
  return [
    ...existing,
    { label: t('adminManage.masterData.summaryOptionNewGroup'), value: NEW_SUMMARY_GROUP_KEY },
  ];
});

// Category Drilldown Items
const categoryDrillDownItems = computed(() => {
  if (!selectedCategoryForDrillDown.value) return [];
  return store.defectSubCategories.filter(
    (sc) => sc.category?.categoryId === selectedCategoryForDrillDown.value?.categoryId
  );
});

function getSubCategoriesCount(categoryId: number) {
  return store.defectSubCategories.filter(
    (sc) => sc.category?.categoryId === categoryId
  ).length;
}

function getCategoryName(categoryId?: number) {
  if (!categoryId) return '';
  const found = store.defectCategories.find((c) => c.categoryId === categoryId);
  return found?.name || '';
}

// Top "+ เพิ่มข้อมูล" Handler based on active tab
function handleAddNew() {
  if (activeTab.value === 'rooms') openRoomModal();
  else if (activeTab.value === 'subRooms') openSubRoomModal();
  else if (activeTab.value === 'floors') openFloorModal();
  else if (activeTab.value === 'defectCategories') openCategoryModal();
  else if (activeTab.value === 'defectSubCategories') openSubCategoryModal();
  else if (activeTab.value === 'summaryTemplates') openSummaryTemplateModal();
}

// Open Category Drill Down Dialog
function openCategoryDrillDown(cat: DefectCategory) {
  selectedCategoryForDrillDown.value = cat;
  inlineSubCategoryForm.value = { name: '', nameEn: '' };
  showCategoryDrillDownDialog.value = true;
}

// Inline Add Sub Category inside Drill Down Dialog
async function handleInlineAddSubCategory() {
  if (!selectedCategoryForDrillDown.value) return;
  saving.value = true;
  try {
    await store.createDefectSubCategory({
      name: inlineSubCategoryForm.value.name,
      nameEn: inlineSubCategoryForm.value.nameEn,
      categoryId: selectedCategoryForDrillDown.value.categoryId,
    });
    inlineSubCategoryForm.value = { name: '', nameEn: '' };
    await nextTick();
    inlineSubCategoryFormRef.value?.resetValidation();
    $q.notify({ type: 'positive', message: t('adminManage.masterData.notifyInlineAddSuccess') });
  } catch (err: unknown) {
    console.error(err);
    $q.notify({ type: 'negative', message: t('adminManage.masterData.notifySaveError') });
  } finally {
    saving.value = false;
  }
}

// 1. Rooms Dialog
function openRoomModal(row?: Room) {
  if (row) {
    isEdit.value = true;
    editId.value = row.roomId;
    roomForm.value = { roomName: row.roomName, roomNameEn: row.roomNameEn || '' };
  } else {
    isEdit.value = false;
    editId.value = null;
    roomForm.value = { roomName: '', roomNameEn: '' };
  }
  showRoomModal.value = true;
}

async function saveRoom() {
  saving.value = true;
  try {
    if (isEdit.value && editId.value) {
      await store.updateRoom(editId.value, roomForm.value);
      $q.notify({ type: 'positive', message: t('adminManage.masterData.notifySaveRoomSuccessEdit') });
    } else {
      await store.createRoom(roomForm.value);
      $q.notify({ type: 'positive', message: t('adminManage.masterData.notifySaveRoomSuccessAdd') });
    }
    showRoomModal.value = false;
  } catch (err: unknown) {
    console.error(err);
    $q.notify({ type: 'negative', message: t('adminManage.masterData.notifySaveError') });
  } finally {
    saving.value = false;
  }
}

// 2. SubRooms Dialog
function openSubRoomModal(row?: SubRoom) {
  if (row) {
    isEdit.value = true;
    editId.value = row.subRoomId;
    subRoomForm.value = { roomName: row.roomName, roomNameEn: row.roomNameEn || '' };
  } else {
    isEdit.value = false;
    editId.value = null;
    subRoomForm.value = { roomName: '', roomNameEn: '' };
  }
  showSubRoomModal.value = true;
}

async function saveSubRoom() {
  saving.value = true;
  try {
    if (isEdit.value && editId.value) {
      await store.updateSubRoom(editId.value, subRoomForm.value);
      $q.notify({ type: 'positive', message: t('adminManage.masterData.notifySaveSubRoomSuccessEdit') });
    } else {
      await store.createSubRoom(subRoomForm.value);
      $q.notify({ type: 'positive', message: t('adminManage.masterData.notifySaveSubRoomSuccessAdd') });
    }
    showSubRoomModal.value = false;
  } catch (err: unknown) {
    console.error(err);
    $q.notify({ type: 'negative', message: t('adminManage.masterData.notifySaveError') });
  } finally {
    saving.value = false;
  }
}

// 3. Category Dialog
function openCategoryModal(row?: DefectCategory) {
  if (row) {
    isEdit.value = true;
    editId.value = row.categoryId;
    categoryForm.value = { name: row.name, nameEn: row.nameEn || '' };
  } else {
    isEdit.value = false;
    editId.value = null;
    categoryForm.value = { name: '', nameEn: '' };
  }
  showCategoryModal.value = true;
}

async function saveCategory() {
  saving.value = true;
  try {
    if (isEdit.value && editId.value) {
      await store.updateDefectCategory(editId.value, categoryForm.value);
      $q.notify({ type: 'positive', message: t('adminManage.masterData.notifySaveCatSuccessEdit') });
    } else {
      await store.createDefectCategory(categoryForm.value);
      $q.notify({ type: 'positive', message: t('adminManage.masterData.notifySaveCatSuccessAdd') });
    }
    showCategoryModal.value = false;
  } catch (err: unknown) {
    console.error(err);
    $q.notify({ type: 'negative', message: t('adminManage.masterData.notifySaveError') });
  } finally {
    saving.value = false;
  }
}

// 4. SubCategory Dialog
function openSubCategoryModal(row?: DefectSubCategory) {
  if (row) {
    isEdit.value = true;
    editId.value = row.subCategoryId;
    subCategoryForm.value = {
      name: row.name,
      nameEn: row.nameEn || '',
      categoryId: row.category?.categoryId || null,
    };
  } else {
    isEdit.value = false;
    editId.value = null;
    subCategoryForm.value = {
      name: '',
      nameEn: '',
      categoryId: store.defectCategories[0]?.categoryId || null,
    };
  }
  showSubCategoryModal.value = true;
}

async function saveSubCategory() {
  if (!subCategoryForm.value.categoryId) {
    $q.notify({ type: 'warning', message: t('adminManage.masterData.parentCategoryRequired') });
    return;
  }
  saving.value = true;
  try {
    if (isEdit.value && editId.value) {
      await store.updateDefectSubCategory(editId.value, {
        name: subCategoryForm.value.name,
        nameEn: subCategoryForm.value.nameEn,
        categoryId: subCategoryForm.value.categoryId,
      });
      $q.notify({ type: 'positive', message: t('adminManage.masterData.notifySaveSubCatSuccessEdit') });
    } else {
      await store.createDefectSubCategory({
        name: subCategoryForm.value.name,
        nameEn: subCategoryForm.value.nameEn,
        categoryId: subCategoryForm.value.categoryId,
      });
      $q.notify({ type: 'positive', message: t('adminManage.masterData.notifySaveSubCatSuccessAdd') });
    }
    showSubCategoryModal.value = false;
  } catch (err: unknown) {
    console.error(err);
    $q.notify({ type: 'negative', message: t('adminManage.masterData.notifySaveError') });
  } finally {
    saving.value = false;
  }
}

// 5. Floor Dialog
function openFloorModal(row?: Floor) {
  if (row) {
    isEdit.value = true;
    editId.value = row.floorId;
    floorForm.value = {
      label: row.label,
      labelEn: row.labelEn || '',
      floorOrder: row.floorOrder ?? 0,
    };
  } else {
    isEdit.value = false;
    editId.value = null;
    const nextOrder =
      store.floors.length > 0
        ? Math.max(...store.floors.map((f) => f.floorOrder ?? 0)) + 1
        : 0;
    floorForm.value = { label: '', labelEn: '', floorOrder: nextOrder };
  }
  showFloorModal.value = true;
}

async function saveFloor() {
  saving.value = true;
  try {
    const payload = {
      label: floorForm.value.label,
      labelEn: floorForm.value.labelEn,
      ...(typeof floorForm.value.floorOrder === 'number' && !Number.isNaN(floorForm.value.floorOrder)
        ? { floorOrder: floorForm.value.floorOrder }
        : {}),
    };
    if (isEdit.value && editId.value) {
      await store.updateFloor(editId.value, payload);
      $q.notify({ type: 'positive', message: t('adminManage.masterData.notifySaveFloorSuccessEdit') });
    } else {
      await store.createFloor(payload);
      $q.notify({ type: 'positive', message: t('adminManage.masterData.notifySaveFloorSuccessAdd') });
    }
    showFloorModal.value = false;
  } catch (err: unknown) {
    console.error(err);
    $q.notify({ type: 'negative', message: t('adminManage.masterData.notifySaveError') });
  } finally {
    saving.value = false;
  }
}

// 6. Summary Template Drill-Down & Options
function openSummaryTemplateDrillDown(tpl: SummaryTemplateMaster) {
  selectedSummaryTemplateId.value = tpl.templateId;
  const firstGroup = tpl.options?.[0]?.group?.trim() || (tpl.options?.length ? '__general__' : null);
  inlineSummaryOptionForm.value = {
    groupMode: firstGroup ?? NEW_SUMMARY_GROUP_KEY,
    newGroup: '',
    newGroupEn: '',
    newType: 'radio',
    value: '',
    valueEn: '',
  };
  showSummaryDrillDownDialog.value = true;
}

async function handleInlineAddSummaryOption() {
  const tpl = selectedSummaryTemplateForDrillDown.value;
  if (!tpl) return;

  const isNewGroup = inlineSummaryOptionForm.value.groupMode === NEW_SUMMARY_GROUP_KEY;
  const matchedGroup = !isNewGroup
    ? drillDownSummaryOptionGroups.value.find((g) => g.key === inlineSummaryOptionForm.value.groupMode)
    : null;

  const group = isNewGroup
    ? inlineSummaryOptionForm.value.newGroup.trim()
    : matchedGroup?.group || '';
  const groupEn = isNewGroup
    ? inlineSummaryOptionForm.value.newGroupEn.trim()
    : matchedGroup?.groupEn || '';
  const type: 'radio' | 'checkbox' = isNewGroup
    ? inlineSummaryOptionForm.value.newType
    : (matchedGroup?.type ?? 'radio');

  saving.value = true;
  try {
    await store.createSummaryTemplateOption({
      templateId: tpl.templateId,
      value: inlineSummaryOptionForm.value.value.trim(),
      valueEn: inlineSummaryOptionForm.value.valueEn.trim(),
      group,
      groupEn,
      type,
    });
    inlineSummaryOptionForm.value = {
      groupMode: group || '__general__',
      newGroup: '',
      newGroupEn: '',
      newType: 'radio',
      value: '',
      valueEn: '',
    };
    await nextTick();
    inlineSummaryOptionFormRef.value?.resetValidation();
    $q.notify({ type: 'positive', message: t('adminManage.masterData.notifySaveSummaryOptionAdd') });
  } catch (err: unknown) {
    console.error(err);
    $q.notify({ type: 'negative', message: t('adminManage.masterData.notifySaveError') });
  } finally {
    saving.value = false;
  }
}

function getActiveSummaryOptionsCount(tpl: SummaryTemplateMaster) {
  return (tpl.options ?? []).filter((o) => o.isActive !== false).length;
}

async function toggleSummaryTemplateActive(tpl: SummaryTemplateMaster) {
  saving.value = true;
  try {
    await store.updateSummaryTemplate(tpl.templateId, {
      isActive: tpl.isActive === false,
    });
  } catch (err: unknown) {
    console.error(err);
    $q.notify({ type: 'negative', message: t('adminManage.masterData.notifySaveError') });
  } finally {
    saving.value = false;
  }
}

async function toggleSummaryOptionActive(opt: SummaryTemplateOptionMaster) {
  saving.value = true;
  try {
    await store.updateSummaryTemplateOption(opt.optionId, {
      isActive: opt.isActive === false,
    });
  } catch (err: unknown) {
    console.error(err);
    $q.notify({ type: 'negative', message: t('adminManage.masterData.notifySaveError') });
  } finally {
    saving.value = false;
  }
}

async function moveSummaryOption(
  options: SummaryTemplateOptionMaster[],
  index: number,
  direction: -1 | 1,
) {
  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= options.length) return;

  const ids = options.map((o) => o.optionId);
  const currentId = ids[index]!;
  ids[index] = ids[targetIndex]!;
  ids[targetIndex] = currentId;

  reorderingOptions.value = true;
  try {
    await store.reorderSummaryTemplateOptions(ids);
  } catch (err: unknown) {
    console.error(err);
    $q.notify({ type: 'negative', message: t('adminManage.masterData.notifySaveError') });
  } finally {
    reorderingOptions.value = false;
  }
}

function pickSummaryCategory(cat: { category: string; categoryEn: string }) {
  summaryTemplateForm.value.category = cat.category;
  summaryTemplateForm.value.categoryEn = cat.categoryEn;
}

function openSummaryTemplateModal(row?: SummaryTemplateMaster) {
  if (row) {
    isEdit.value = true;
    editId.value = row.templateId;
    summaryTemplateForm.value = {
      category: row.category,
      categoryEn: row.categoryEn || '',
      label: row.label,
      labelEn: row.labelEn || '',
      isActive: row.isActive !== false,
      sortOrder: row.sortOrder ?? 0,
    };
  } else {
    isEdit.value = false;
    editId.value = null;
    const defaultCat = existingSummaryCategories.value[0];
    const nextOrder =
      store.summaryTemplates.length > 0
        ? Math.max(...store.summaryTemplates.map((tpl) => tpl.sortOrder ?? 0)) + 1
        : 1;
    summaryTemplateForm.value = {
      category: defaultCat?.category ?? '',
      categoryEn: defaultCat?.categoryEn ?? '',
      label: '',
      labelEn: '',
      isActive: true,
      sortOrder: nextOrder,
    };
  }
  showSummaryTemplateModal.value = true;
}

async function saveSummaryTemplate() {
  saving.value = true;
  try {
    const sortOrder =
      typeof summaryTemplateForm.value.sortOrder === 'number' &&
      !Number.isNaN(summaryTemplateForm.value.sortOrder) &&
      summaryTemplateForm.value.sortOrder >= 0
        ? summaryTemplateForm.value.sortOrder
        : 0;
    const payload = {
      category: summaryTemplateForm.value.category.trim(),
      categoryEn: summaryTemplateForm.value.categoryEn.trim(),
      label: summaryTemplateForm.value.label.trim(),
      labelEn: summaryTemplateForm.value.labelEn.trim(),
      isActive: summaryTemplateForm.value.isActive,
      sortOrder,
    };
    if (isEdit.value && editId.value) {
      await store.updateSummaryTemplate(editId.value, payload);
      $q.notify({
        type: 'positive',
        message: t('adminManage.masterData.notifySaveSummaryTemplateEdit'),
      });
    } else {
      await store.createSummaryTemplate(payload);
      $q.notify({
        type: 'positive',
        message: t('adminManage.masterData.notifySaveSummaryTemplateAdd'),
      });
    }
    showSummaryTemplateModal.value = false;
  } catch (err: unknown) {
    console.error(err);
    $q.notify({ type: 'negative', message: t('adminManage.masterData.notifySaveError') });
  } finally {
    saving.value = false;
  }
}

function openSummaryOptionModal(opt: SummaryTemplateOptionMaster) {
  summaryOptionEditId.value = opt.optionId;
  summaryOptionForm.value = {
    value: opt.value,
    valueEn: opt.valueEn || '',
    group: opt.group || '',
    groupEn: opt.groupEn || '',
    type: opt.type === 'checkbox' ? 'checkbox' : 'radio',
    isActive: opt.isActive !== false,
    sortOrder: opt.sortOrder ?? 0,
  };
  showSummaryOptionModal.value = true;
}

async function saveSummaryOption() {
  if (!summaryOptionEditId.value) return;
  saving.value = true;
  try {
    const sortOrder =
      typeof summaryOptionForm.value.sortOrder === 'number' &&
      !Number.isNaN(summaryOptionForm.value.sortOrder) &&
      summaryOptionForm.value.sortOrder >= 0
        ? summaryOptionForm.value.sortOrder
        : 0;
    await store.updateSummaryTemplateOption(summaryOptionEditId.value, {
      value: summaryOptionForm.value.value.trim(),
      valueEn: summaryOptionForm.value.valueEn.trim(),
      group: summaryOptionForm.value.group.trim(),
      groupEn: summaryOptionForm.value.groupEn.trim(),
      type: summaryOptionForm.value.type,
      isActive: summaryOptionForm.value.isActive,
      sortOrder,
    });
    $q.notify({
      type: 'positive',
      message: t('adminManage.masterData.notifySaveSummaryOptionEdit'),
    });
    showSummaryOptionModal.value = false;
  } catch (err: unknown) {
    console.error(err);
    $q.notify({ type: 'negative', message: t('adminManage.masterData.notifySaveError') });
  } finally {
    saving.value = false;
  }
}

// Delete Confirmation
function confirmDelete(
  type:
    | 'room'
    | 'subRoom'
    | 'floor'
    | 'category'
    | 'subCategory'
    | 'summaryTemplate'
    | 'summaryOption',
  id: number,
  name: string,
) {
  $q.dialog({
    title: t('adminManage.masterData.confirmDeleteTitle'),
    message: t('adminManage.masterData.confirmDeleteMsg', { name }),
    cancel: true,
    persistent: true,
    ok: { label: t('adminManage.masterData.confirmDeleteBtn'), color: 'negative', flat: true },
  }).onOk(() => {
    void (async () => {
      try {
        if (type === 'room') await store.deleteRoom(id);
        else if (type === 'subRoom') await store.deleteSubRoom(id);
        else if (type === 'floor') await store.deleteFloor(id);
        else if (type === 'category') await store.deleteDefectCategory(id);
        else if (type === 'subCategory') await store.deleteDefectSubCategory(id);
        else if (type === 'summaryTemplate') await store.deleteSummaryTemplate(id);
        else if (type === 'summaryOption') await store.deleteSummaryTemplateOption(id);

        $q.notify({ type: 'positive', message: t('adminManage.masterData.notifyDeleteSuccess') });
      } catch (err: unknown) {
        console.error(err);
        const response = (err as { response?: { status?: number; data?: { message?: string } } })
          ?.response;
        const isSummaryConflict =
          response?.status === 409 &&
          (type === 'summaryTemplate' || type === 'summaryOption');
        $q.notify({
          type: 'negative',
          message: isSummaryConflict
            ? t('adminManage.masterData.notifySummaryDeleteConflictHint')
            : response?.data?.message || t('adminManage.masterData.notifyDeleteError'),
        });
      }
    })();
  });
}
</script>

<style scoped>
.admin-master-data-page {
  max-width: 1200px;
  margin: 0 auto;
}

.header-bg {
  border-bottom-left-radius: 20px;
  border-bottom-right-radius: 20px;
}

.action-btn-primary {
  height: 42px;
  border-radius: 14px;
  font-weight: 600;
  font-size: 13px;
}

/* ธีมสีต่อหมวด: ห้องหลัก=ฟ้า, ห้องย่อย=เขียวเทอร์คอยส์, ประเภทงาน=ม่วง, ตำหนิย่อย=ส้ม */
.theme-rooms {
  --tone: #1976d2;
  --tone-soft: #e3f2fd;
  --tone-dark: #0d47a1;
}

.theme-subrooms {
  --tone: #00897b;
  --tone-soft: #e0f2f1;
  --tone-dark: #00695c;
}

.theme-floors {
  --tone: #0288d1;
  --tone-soft: #e1f5fe;
  --tone-dark: #01579b;
}

.theme-categories {
  --tone: #5e35b1;
  --tone-soft: #ede7f6;
  --tone-dark: #4527a0;
}

.theme-subcats {
  --tone: #ef6c00;
  --tone-soft: #fff3e0;
  --tone-dark: #e65100;
}

.theme-summary {
  --tone: #2e7d32;
  --tone-soft: #e8f5e9;
  --tone-dark: #1b5e20;
}

.summary-drill-body :deep(.dialog-field-label) {
  font-size: 13px;
  font-weight: 600;
  color: #55606e;
  margin-bottom: 6px;
}

.summary-drill-body :deep(.q-field__control) {
  border-radius: 12px;
}

.summary-inline-card {
  background: #f8fafc;
  border: 1px solid #ebeff4;
  border-radius: 16px;
  padding: 16px;
}

.summary-group-chip {
  font-weight: 500;
  padding: 4px 10px;
}

.summary-type-toggle {
  border-radius: 12px;
  overflow: hidden;
}

.summary-inline-submit-btn {
  border-radius: 12px;
  height: 44px;
  font-weight: 600;
}

.summary-option-group-box {
  border: 1px solid #eef0f4;
  border-radius: 14px;
  overflow: hidden;
  background: #ffffff;
}

.summary-option-group-head {
  padding: 10px 14px;
  background: #fafbfc;
  border-bottom: 1px solid #eef0f4;
  gap: 8px;
}

.summary-type-pill {
  font-size: 11px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  flex-shrink: 0;
}

.summary-option-row {
  padding: 10px 14px;
}

.summary-option-row--inactive {
  opacity: 0.6;
  background: #fafafa;
}

.summary-card--inactive {
  opacity: 0.65;
}

.summary-option-avatar {
  min-width: 32px;
  padding-right: 8px;
}

.tone-avatar {
  background: var(--tone-soft);
  color: var(--tone);
}

.tone-btn {
  color: var(--tone);
}

.tone-text {
  color: var(--tone-dark);
}

.kpi-card {
  height: 100%;
  background: #ffffff;
  border-radius: 16px;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease,
    background-color 0.2s ease;
}

.kpi-card:hover {
  transform: translateY(-2px);
}

.kpi-col {
  min-width: 0;
}

/* มือถือ: การ์ด KPI 6 ใบแบ่งเป็น 3 คอลัมน์ x 2 แถว จัดเนื้อหาแนวตั้งให้อ่านง่ายไม่เบียดกัน */
@media (max-width: 599.98px) {
  .kpi-row {
    --kpi-gap: 6px;
    margin-left: calc(-1 * var(--kpi-gap));
    margin-top: calc(-1 * var(--kpi-gap));
  }
  .kpi-row > .kpi-col {
    padding-left: var(--kpi-gap);
    padding-top: var(--kpi-gap);
  }
  .kpi-row .q-card__section {
    flex-direction: column;
    justify-content: center;
    text-align: center;
    padding: 8px 2px;
  }
  .kpi-row .q-avatar {
    font-size: 30px !important;
  }
  .kpi-row .q-card__section > div:not(.q-avatar) {
    margin-left: 0;
    margin-top: 4px;
    min-width: 0;
    width: 100%;
  }
  .kpi-row .text-caption {
    font-size: 10px;
    line-height: 1.25;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .kpi-row .text-h6 {
    font-size: 1rem;
    line-height: 1.3;
  }
}

.kpi-card.kpi-card--active {
  outline: 2px solid var(--tone);
  outline-offset: -1px;
  background: var(--tone-soft);
}

.kpi-card.kpi-card--active .tone-avatar {
  background: #ffffff;
}

.kpi-card:focus-visible {
  outline: 2px solid var(--tone);
  outline-offset: 2px;
}

.kpi-card.cursor-pointer {
  user-select: none;
  -webkit-user-select: none;
  caret-color: transparent;
  -webkit-tap-highlight-color: transparent;
}

.search-input {
  background: #ffffff;
  border-radius: 24px;
  padding: 4px 16px;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05);
}

.shrink-0 {
  flex-shrink: 0;
}

.tag-badge {
  font-size: 12px;
  font-weight: 500;
  padding: 4px 8px;
  border-radius: 6px;
  font-variant-numeric: tabular-nums;
}

/* หน้าตาเดียวกับ AdminMasterDataFormDialog */
.drill-dialog-card {
  width: 100%;
  max-width: 480px;
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
}
@media (min-width: 600px) {
  .drill-dialog-card {
    max-width: 560px;
  }
}
.drill-dialog-header {
  padding: 20px 24px;
}
.drill-dialog-header-icon {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #1976d2;
  flex-shrink: 0;
}
.drill-dialog-title {
  font-size: 18px;
  line-height: 1.3;
}
.drill-dialog-close-btn {
  background-color: #f2f4f7;
  transition: background-color 0.15s ease;
}
.drill-dialog-close-btn:hover {
  background-color: #e7ebf0;
}
.drill-dialog-body {
  padding: 22px 24px;
  max-height: 70vh;
  overflow-y: auto;
}
@media (max-width: 599px) {
  .drill-dialog-header,
  .drill-dialog-body {
    padding-left: 16px;
    padding-right: 16px;
  }
  .drill-dialog-title {
    font-size: 16px;
  }
}

.gap-xs {
  gap: 4px;
}

.gap-sm {
  gap: 8px;
}
</style>
