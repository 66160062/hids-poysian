<template>
  <q-page class="bg-grey-1">
    <!-- Header -->
    <div class="header-bar bg-white row items-center justify-between q-px-md q-py-sm">
      <q-icon
        name="arrow_back_ios_new"
        color="primary"
        size="24px"
        class="cursor-pointer job-back-icon"
        @click="goBack"
      />
      <div class="text-weight-bold job-detail-title">
        {{ t('adminJobs.inspection.detailTitle') }}
      </div>
      <q-btn flat no-caps :label="t('adminJobs.inspection.edit')" color="primary" @click="onEdit" />
    </div>

    <!-- Loading State: แสดงผ่าน $q.loading แบบเต็มจอ (ดู onMounted) เว้นพื้นที่ไว้กันเลย์เอาต์กระโดด -->
    <div v-if="isLoading" style="min-height: 60vh"></div>

    <div v-else class="detail-content bg-white modern-font q-px-lg q-pb-md">
      <!-- House Image -->
      <div
        class="house-image-wrapper"
        :class="job.projectImage ? 'cursor-pointer' : ''"
        :tabindex="job.projectImage ? 0 : -1"
        :role="job.projectImage ? 'button' : undefined"
        @click="viewProjectImage"
        @keyup.enter="viewProjectImage"
      >
        <template v-if="job.projectImage">
          <q-img loading="eager" :src="job.projectImage" fit="cover" height="100%" class="house-img-bg" />
          <q-img loading="eager" :src="job.projectImage" fit="contain" height="100%" class="house-img-fg" />
        </template>
        <div v-else class="house-img-placeholder row items-center justify-center bg-grey-2">
          <q-icon name="home" size="64px" color="grey-4" />
        </div>
      </div>

      <!-- Project Name -->
      <div class="text-primary text-weight-bold q-mt-sm q-mb-xs" style="font-size: 18px; line-height: 1.4; word-break: break-word">
        {{ t('adminJobs.inspection.projectLabel') }} {{ pickLocalized(job.projectName, job.projectNameEn) }}
      </div>

      <!-- Inspection Type & Status Chips (Left-aligned) -->
      <div class="row items-center q-gutter-x-md q-mb-sm">
        <q-chip
          v-if="isDefect(job.inspectionType)"
          outline
          color="primary"
          text-color="primary"
          dense
          class="text-caption text-weight-bold q-px-sm"
          style="min-height: 24px;"
        >
          {{ t('adminJobs.inspection.badgeInspection') }}
        </q-chip>
        <q-chip
          v-else-if="isConstruction(job.inspectionType)"
          outline
          color="warning"
          text-color="warning"
          dense
          class="text-caption text-weight-bold q-px-sm"
          style="min-height: 24px;"
        >
          {{ t('adminJobs.inspection.badgeConstruction') }}
        </q-chip>
        <q-chip
          dense
          :color="getRoundStatusColor(job.status)"
          text-color="dark"
          class="text-caption text-weight-bold q-px-sm"
          style="min-height: 24px;"
        >
          {{ jobStatusLabel(job.status, job.roundNumber) }}
        </q-chip>
      </div>

      <!-- Address & Type & Area & Map -->
      <div class="row items-center justify-between no-wrap q-mb-sm">
        <div class="column q-gutter-y-sm col q-pr-sm" style="min-width: 0">
          <div class="row items-start no-wrap q-gutter-x-sm">
            <q-icon name="place" color="primary" size="18px" style="flex-shrink: 0; margin-top: 1px" />
            <span class="text-dark" style="font-size: 12px; font-weight: 500; word-break: break-word; line-height: 1.5">
              : {{ job.address }}
            </span>
          </div>
          <div class="row items-center no-wrap q-gutter-x-sm">
            <q-icon name="home" color="primary" size="18px" style="flex-shrink: 0" />
            <span class="text-dark ellipsis" style="font-size: 12px; font-weight: 500">
              : {{ job.houseType }}
            </span>
          </div>
          <div class="row items-center no-wrap q-gutter-x-sm">
            <q-icon name="open_in_full" color="primary" size="18px" style="flex-shrink: 0" />
            <span class="text-dark" style="font-size: 12px; font-weight: 500">
              : {{ job.area }} {{ t('adminJobs.inspection.sqm') }}
            </span>
          </div>
          <div
            v-if="job.appointmentDate && job.appointmentDate !== '-'"
            class="row items-center no-wrap q-gutter-x-sm"
          >
            <q-icon name="calendar_today" color="primary" size="18px" style="flex-shrink: 0" />
            <span class="text-dark" style="font-size: 12px; font-weight: 500">
              : {{ job.appointmentDate }}
            </span>
          </div>
        </div>
        <q-btn round outline color="primary" icon="location_on" size="md" style="flex-shrink: 0" @click="openGoogleMaps" />
      </div>

      <!-- House Plan -->
      <div class="row items-center justify-between no-wrap q-gutter-md q-mb-sm">
        <div
          v-if="job.housePlanImage"
          class="plan-thumb relative-position cursor-pointer"
          tabindex="0"
          role="button"
          @click="viewPlan"
          @keyup.enter="viewPlan"
        >
          <q-img loading="eager" :src="job.housePlanImage" class="plan-img" fit="cover" />
        </div>
        <div
          v-else
          class="plan-thumb-empty row items-center justify-center bg-grey-2 rounded-borders"
        >
          <q-icon name="architecture" size="40px" color="grey-4" />
        </div>

        <q-btn
          unelevated
          color="primary"
          :label="t('adminJobs.inspection.viewPlan')"
          icon="grid_view"
          class="plan-btn"
          no-caps
          @click="viewPlan"
        />
      </div>

      <q-separator color="primary" style="opacity: 0.5; height: 1px" class="q-my-md" />

      <!-- Customer Contact -->
      <div class="row items-center justify-between no-wrap q-mb-sm">
        <div class="column q-gutter-y-sm">
          <div class="row items-center q-gutter-x-sm text-grey-6">
            <q-icon name="person" size="14px" />
            <span class="text-caption">{{ t('adminJobs.inspection.customerLabel') }}</span>
          </div>
          <div class="text-primary text-weight-bold" style="font-size: 14px">
            {{ job.customerName }}
          </div>
          <div class="row items-center q-gutter-x-sm">
            <q-icon name="phone_in_talk" color="primary" size="18px" />
            <span class="text-dark" style="font-size: 12px; font-weight: 500">
              : {{ job.customerPhone }}
              | {{ job.customerPhone2 }}
              | {{ job.customerPhone3 }}
            </span>
          </div>
          <div class="row items-center q-gutter-x-sm">
            <q-icon name="mail_outline" color="primary" size="18px" />
            <span class="text-dark" style="font-size: 12px; font-weight: 500">
              : {{ job.customerEmail }}
              | {{ job.customerEmail2 }}
              | {{ job.customerEmail3 }}
            </span>
          </div>
        </div>
        <q-btn
          round
          outline
          color="primary"
          icon="phone_in_talk"
          size="md"
          tag="a"
          :href="`tel:${job.customerPhone}`"
          :disable="!job.customerPhone || job.customerPhone === '-'"
        />
      </div>

      <q-separator color="primary" style="opacity: 0.5; height: 1px" class="q-my-md" />

      <!-- Coordinator Contact -->
      <div class="column q-gutter-y-sm q-mb-sm">
        <div class="row items-center q-gutter-x-sm text-grey-6">
          <q-icon name="contacts" size="14px" />
          <span class="text-caption">{{ t('adminJobs.inspection.coordinatorLabel') }}</span>
        </div>
        <div class="text-primary text-weight-bold" style="font-size: 14px">
          {{ job.coordName }}
        </div>
        <div class="row items-center q-gutter-x-sm">
          <q-icon name="phone_in_talk" color="primary" size="18px" />
          <span class="text-dark" style="font-size: 12px; font-weight: 500">
            : {{ job.coordPhone }}
          </span>
        </div>
        <div class="row items-center q-gutter-x-sm">
          <q-icon name="mail_outline" color="primary" size="18px" />
          <span class="text-dark" style="font-size: 12px; font-weight: 500">
            : {{ job.coordEmail }}
          </span>
        </div>
        <div class="row items-center q-gutter-x-sm">
          <q-icon name="chat" color="primary" size="18px" />
          <span class="text-dark" style="font-size: 12px; font-weight: 500">
            : {{ t('adminJobs.inspection.lineIdPrefix') }} {{ job.coordLine }}
          </span>
        </div>
      </div>

      <q-separator color="primary" style="opacity: 0.5; height: 1px" class="q-my-md" />

      <!-- Share Links Card -->
      <q-card flat bordered class="q-mb-md report-card">
        <q-card-section>
          <div class="row items-center q-mb-md">
            <q-icon name="share" color="primary" size="22px" class="q-mr-sm" />
            <div class="text-subtitle2 text-weight-bold">
              {{ t('adminJobs.inspection.shareLinksTitle') }}
            </div>
          </div>

          <div class="q-mb-md">
            <div class="text-caption text-grey-7 q-mb-xs">
              {{ t('adminJobs.inspection.forCustomerLabel') }}
            </div>
            <div class="row items-stretch no-wrap share-link-row">
              <q-input
                :model-value="customerShareUrl"
                readonly
                dense
                outlined
                class="col share-link-input"
                bg-color="white"
              />
              <q-btn
                unelevated
                color="primary"
                icon="content_copy"
                :label="t('adminJobs.inspection.copyLink')"
                no-caps
                class="share-copy-btn"
                :disable="!customerShareUrl"
                @click="copyCustomerText('link', customerShareUrl)"
              />
            </div>
            <div class="row items-center q-mt-xs">
              <div v-if="shareCodeError" class="text-caption text-negative">
                {{ shareCodeError }}
              </div>
              <div v-else class="text-caption text-grey-5">
                {{ t('adminJobs.inspection.customerShortLinkNote') }}
              </div>
              <span
                v-if="copyFeedback?.key === 'link'"
                class="text-caption q-ml-sm"
                :class="copyFeedback.ok ? 'text-positive' : 'text-negative'"
                role="status"
              >
                {{
                  copyFeedback.ok
                    ? t('adminJobs.inspection.copiedInline')
                    : t('adminJobs.inspection.copyFailedInline')
                }}
              </span>
            </div>

            <div class="text-caption text-grey-7 q-mt-md q-mb-xs">
              {{ t('adminJobs.inspection.shareMessageLabel') }}
            </div>
            <q-input
              :model-value="customerShareMessage"
              type="textarea"
              readonly
              outlined
              autogrow
              bg-color="white"
              class="share-link-input share-message-preview"
            />
            <div class="row items-center q-mt-sm q-gutter-sm">
              <q-btn
                unelevated
                color="primary"
                icon="content_copy"
                :label="t('adminJobs.inspection.copyMessage')"
                no-caps
                class="share-copy-btn"
                :disable="!customerShareUrl"
                @click="copyCustomerText('message', customerShareMessage)"
              />
              <q-btn
                unelevated
                color="positive"
                icon="send"
                :label="t('adminJobs.inspection.sendViaLine')"
                no-caps
                class="share-copy-btn"
                type="a"
                :href="lineShareHref"
                target="_blank"
                rel="noopener noreferrer"
                :disable="!customerShareUrl"
              />
              <q-btn
                flat
                dense
                color="negative"
                icon="autorenew"
                :label="t('adminJobs.inspection.rotateLink')"
                no-caps
                class="revoke-link-btn"
                :loading="isRotatingCustomer"
                :disable="!customerShareUrl"
                @click="confirmRotateCustomerLink"
              />
              <span
                v-if="copyFeedback?.key === 'message'"
                class="text-caption"
                :class="copyFeedback.ok ? 'text-positive' : 'text-negative'"
                role="status"
              >
                {{
                  copyFeedback.ok
                    ? t('adminJobs.inspection.copiedInline')
                    : t('adminJobs.inspection.copyFailedInline')
                }}
              </span>
            </div>
          </div>

          <div>
            <div class="row items-center justify-between q-mb-xs">
              <div class="text-caption text-grey-7">
                {{ t('adminJobs.inspection.forContractorLabel') }}
              </div>
              <q-chip
                dense
                size="sm"
                :color="contractorShareEnabled ? 'green-2' : 'grey-3'"
                text-color="dark"
              >
                {{
                  contractorShareEnabled
                    ? t('adminJobs.inspection.enabled')
                    : t('adminJobs.inspection.disabled')
                }}
              </q-chip>
            </div>
            <div class="row items-stretch no-wrap share-link-row">
              <q-input
                :model-value="contractorShareUrl"
                readonly
                dense
                outlined
                class="col share-link-input"
                bg-color="white"
                :placeholder="
                  contractorShareEnabled ? '' : t('adminJobs.inspection.contractorLinkPlaceholder')
                "
              />
              <q-btn
                unelevated
                color="primary"
                icon="content_copy"
                :label="t('adminJobs.inspection.copyLink')"
                no-caps
                class="share-copy-btn"
                :loading="isCopyingContractor"
                :disable="!hasContractor"
                @click="copyShareLink('contractor')"
              >
                <q-tooltip v-if="!hasContractor">
                  {{ t('adminJobs.inspection.contractorRequiredForLink') }}
                </q-tooltip>
              </q-btn>
            </div>
            <div class="row items-center justify-between q-mt-xs">
              <div v-if="!hasContractor" class="text-caption text-negative">
                {{ t('adminJobs.inspection.contractorRequiredForLink') }}
              </div>
              <div v-else class="text-caption text-grey-5">
                {{ t('adminJobs.inspection.contractorLinkNote') }}
              </div>
              <q-btn
                v-if="contractorShareEnabled"
                flat
                dense
                color="negative"
                icon="link_off"
                :label="t('adminJobs.inspection.revokeLink')"
                no-caps
                class="revoke-link-btn"
                :loading="isRevokingContractor"
                @click="confirmRevokeContractorLink"
              />
            </div>
          </div>
        </q-card-section>
      </q-card>

      <!-- Contractor Progress Section (informational / optional) -->
      <div v-if="hasApprovedRound && !isJobClosed" class="q-mb-lg">
        <div class="row items-center justify-between q-mb-sm">
          <div class="text-subtitle2 text-weight-bold">
            {{ t('adminJobs.inspection.contractorProgressTitle') }}
          </div>
          <div
            class="text-caption text-weight-bold tabular-nums"
            :class="job.contractorProgress >= 100 ? 'text-positive' : 'text-primary'"
          >
            {{ Math.round(job.contractorProgress) }}%
          </div>
        </div>
        <q-linear-progress
          rounded
          size="10px"
          :value="job.contractorProgress / 100"
          :color="job.contractorProgress >= 100 ? 'positive' : 'primary'"
          class="q-mb-xs"
        />
        <div class="text-caption text-grey-6 text-right">
          {{ t('adminJobs.inspection.contractorProgressOptionalHint') }}
        </div>
      </div>

      <!-- รอบการตรวจ Section -->
      <div class="text-subtitle2 text-weight-bold q-mb-sm">
        {{ t('adminJobs.inspection.roundsTitle') }}
      </div>
      <div v-if="inspectionRounds.length === 0" class="column items-center q-py-xl report-card">
        <q-icon name="playlist_add_check_circle" size="56px" color="grey-4" class="q-mb-md" />
        <div class="text-body2 text-grey-6 text-center">
          {{ t('adminJobs.inspection.noRoundsYet') }}<br />
          {{ t('adminJobs.inspection.startFirstRoundHint') }}
        </div>
        <q-btn
          unelevated
          color="primary"
          icon="add_circle"
          :label="t('adminJobs.inspection.createNewRound')"
          class="q-mt-lg create-round-btn"
          no-caps
          @click="onCreateRound"
        />
      </div>

      <template v-else>
        <div class="column q-gutter-y-md">
          <q-card
            v-for="round in inspectionRounds"
            :id="`round-card-${round.id}`"
            :key="round.id"
            flat
            bordered
            class="q-pa-md round-card"
          >
            <div class="row items-start justify-between no-wrap q-mb-xs">
              <div>
                <div class="row items-center flex-wrap">
                  <div class="text-weight-bold" style="font-size: 14px; color: #333">
                    {{ t('adminJobs.inspection.roundNumberLabel', { number: round.roundNumber }) }}
                  </div>
                  <q-chip
                    dense
                    :color="getRoundStatusColor(round.status)"
                    text-color="dark"
                    class="text-caption text-weight-bold q-px-sm q-ml-md"
                    style="min-height: 24px;"
                  >
                    {{ jobStatusLabel(round.status) }}
                  </q-chip>
                  <div
                    v-if="round.statusKey === 'SUBMITTED'"
                    class="q-ml-md"
                    :class="roundClosesJob(round) ? 'text-positive' : 'text-orange-8'"
                    style="font-size: 11px"
                  >
                    {{
                      roundClosesJob(round)
                        ? t('adminJobs.inspection.allDefectsVerifiedHint')
                        : t('adminJobs.inspection.openDefectsHint', { count: round.openDefectCount })
                    }}
                  </div>
                </div>
                <div class="text-grey-7 q-mt-xs" style="font-size: 11px">
                  {{ t('adminJobs.inspection.datePrefix') }} {{ round.date }}
                  <q-badge
                    v-if="round.isBackdated"
                    outline
                    color="grey-7"
                    :label="t('adminJobs.inspection.backdatedBadge')"
                    class="q-ml-xs"
                  />
                </div>
                <div
                  v-if="round.inspectors && round.inspectors.length"
                  class="text-grey-7"
                  style="font-size: 11px"
                >
                  {{ t('adminJobs.inspection.inspectorsPrefix') }} {{ round.inspectors.join(', ') }}
                </div>
              </div>

              <q-btn
                unelevated
                color="positive"
                icon="task_alt"
                :label="approveButtonLabel(round)"
                no-caps
                no-wrap
                dense
                class="q-px-sm"
                style="border-radius: 8px; height: 36px; white-space: nowrap; flex-shrink: 0; min-width: max-content;"
                :disable="round.statusKey !== 'SUBMITTED'"
                :loading="isApprovingRound && selectedRound?.id === round.id"
                @click="onApproveRound(round)"
              />
            </div>

            <q-btn
              color="primary"
              class="full-width q-mb-sm action-btn"
              no-caps
              align="between"
              style="border-radius: 10px; height: 44px;"
              @click="goToRoundDefects(round)"
            >
              <span class="text-weight-bold q-ml-sm">
                {{ t('adminJobs.inspection.viewDefectData') }}
              </span>
              <q-icon name="chevron_right" size="24px" />
            </q-btn>

            <q-btn
              color="primary"
              class="full-width q-mb-sm action-btn"
              no-caps
              align="between"
              style="border-radius: 10px; height: 44px;"
              @click="goToSummaryReport(round)"
            >
              <span class="text-weight-bold q-ml-sm">
                {{ t('adminJobs.inspection.viewSummaryReport') }}
              </span>
              <q-icon name="chevron_right" size="24px" />
            </q-btn>

            <q-btn
              color="primary"
              class="full-width action-btn"
              no-caps
              align="between"
              style="border-radius: 10px; height: 44px;"
              :disable="!round.summaryCompletedAt || isGeneratingPdf || round.statusKey === 'CANCELLED'"
              @click="handleViewReport(round)"
            >
              <span class="text-weight-bold q-ml-sm">
                {{ t('adminJobs.inspection.viewReportPdf') }}
              </span>
              <q-icon name="chevron_right" size="24px" />
            </q-btn>

            <div
              v-if="unapproveFeedback?.roundId === round.id"
              class="q-mt-sm"
              role="status"
            >
              <q-banner dense rounded class="bg-amber-1 text-amber-10">
                <template #avatar>
                  <q-icon name="check_circle" color="amber-9" size="20px" />
                </template>
                <span style="font-size: 12px;">
                  {{ t('adminJobs.unapprove.successInline', { number: round.roundNumber }) }}
                </span>
                <template #action>
                  <q-btn flat dense icon="close" size="xs" @click="unapproveFeedback = null" />
                </template>
              </q-banner>
            </div>

            <div
              v-if="cancelFeedback?.roundId === round.id"
              class="q-mt-sm"
              role="status"
            >
              <q-banner dense rounded class="bg-red-1 text-red-10">
                <template #avatar>
                  <q-icon name="event_busy" color="negative" size="20px" />
                </template>
                <span style="font-size: 12px;">
                  {{ t('adminJobs.cancelRound.successInline', { number: round.roundNumber }) }}
                </span>
                <template #action>
                  <q-btn flat dense icon="close" size="xs" @click="cancelFeedback = null" />
                </template>
              </q-banner>
            </div>

            <div
              v-if="
                isAdminRole &&
                (round.statusKey === 'APPROVED' ||
                  (round.statusKey !== 'CANCELLED' && !isJobClosed))
              "
              class="row justify-end q-gutter-xs q-mt-sm"
            >
              <q-btn
                v-if="round.statusKey === 'APPROVED'"
                outline
                dense
                no-caps
                color="warning"
                icon="undo"
                :label="t('adminJobs.unapprove.buttonLabel')"
                :loading="isUnapprovingRound && unapprovingRoundId === round.id"
                class="q-px-sm"
                style="border-radius: 8px; font-size: 12px;"
                @click="onUnapproveRound(round)"
              />
              <q-btn
                v-if="round.statusKey !== 'APPROVED' && round.statusKey !== 'CANCELLED' && !isJobClosed"
                outline
                dense
                no-caps
                color="negative"
                icon="event_busy"
                :label="t('adminJobs.cancelRound.buttonLabel')"
                :loading="isCancellingRound && cancellingRoundId === round.id"
                class="q-px-sm"
                style="border-radius: 8px; font-size: 12px;"
                @click="onCancelRound(round)"
              />
            </div>

            <RoundApprovalHistory
              v-if="isAdminRole"
              :round-id="round.id"
              :refresh-key="approvalHistoryRefreshKey"
            />
          </q-card>
        </div>
        <div class="q-mt-md">
          <div :class="{ 'cursor-not-allowed': cannotCreateRound }">
            <q-btn
              unelevated
              color="primary"
              icon="add_circle"
              :label="t('adminJobs.inspection.createNewRound')"
              class="full-width create-round-btn"
              no-caps
              :disable="cannotCreateRound"
              :style="cannotCreateRound ? 'pointer-events: none;' : ''"
              @click="onCreateRound"
            />
            <q-tooltip
              v-if="cannotCreateRound"
              class="bg-red text-white"
              anchor="top middle"
              self="bottom middle"
            >
              {{
                isJobClosed
                  ? t('adminJobs.inspection.jobClosedNoNewRound')
                  : t('adminJobs.inspection.closeRoundFirst')
              }}
            </q-tooltip>
          </div>
        </div>
      </template>

      <!-- Bottom spacing -->
      <div style="height: 32px" />
    </div>

    <!-- Image Viewer Dialog -->
    <q-dialog v-model="showImageDialog" maximized transition-show="fade" transition-hide="fade">
      <q-card class="bg-black text-white column">
        <q-toolbar class="bg-transparent absolute-top z-top">
          <q-space />
          <q-btn dense flat round icon="close" v-close-popup size="lg" color="white" />
        </q-toolbar>
        <q-card-section class="col flex flex-center q-pa-none">
          <q-img
            loading="eager"
            :src="currentImageUrl"
            fit="contain"
            class="full-height full-width"
          />
        </q-card-section>
      </q-card>
    </q-dialog>

    <!-- House Plan Viewer (ปุ่ม "ดูแปลน") -->
    <PlanPositionDialog v-model="showPlanDialog" :job-id="jobId" readonly />

    <!-- Create New Round Dialog -->
    <q-dialog v-model="showCreateRoundDialog" transition-show="scale" transition-hide="scale">
      <q-card class="create-round-card q-pa-lg">
        <!-- Dialog Header -->
        <div class="row items-center justify-between q-mb-md">
          <div class="text-h6 text-weight-bold text-dark-blue">
            {{ t('adminJobs.inspection.createNewRound') }}
          </div>
          <q-btn icon="close" flat round dense v-close-popup class="text-grey-6 close-dialog-btn" />
        </div>

        <div class="row q-col-gutter-md q-mb-md">
          <!-- Inspection Date Field -->
          <div class="col-12 col-sm-6">
            <div class="text-caption text-grey-7 text-weight-bold q-mb-xs field-label">
              {{ t('adminJobs.inspection.scheduledDateLabel') }}
            </div>
            <q-checkbox
              v-model="isBackdated"
              dense
              :label="t('adminJobs.inspection.backdatedLabel')"
              data-testid="round-backdated-checkbox"
              @update:model-value="onBackdatedToggle"
            />
            <div class="text-caption text-grey-7 q-mb-sm">
              {{ t('adminJobs.inspection.backdatedHint') }}
            </div>
            <q-input
              borderless
              dense
              readonly
              :model-value="scheduledDate ? formatDateDisplay(scheduledDate) : ''"
              placeholder="mm/dd/yyyy"
              class="custom-input cursor-pointer"
              @click="showDatePicker = true"
            >
              <template v-slot:prepend>
                <q-icon name="calendar_month" color="primary" size="20px" class="q-ml-sm" />
              </template>
              <q-popup-proxy
                v-model="showDatePicker"
                transition-show="scale"
                transition-hide="scale"
              >
                <q-date
                  v-model="scheduledDate"
                  mask="YYYY-MM-DD"
                  :options="dateOptions"
                  @update:model-value="showDatePicker = false"
                />
              </q-popup-proxy>
            </q-input>
            <div v-if="roundDateError" class="text-caption text-negative q-mt-xs">
              {{ roundDateError }}
            </div>
          </div>

          <!-- Time Field -->
          <div class="col-12 col-sm-6">
            <div class="text-caption text-grey-7 text-weight-bold q-mb-xs field-label">
              {{ t('adminJobs.inspection.timeSlotLabel') }}
            </div>
            <q-btn-toggle
              v-model="timeInput"
              spread
              no-caps
              rounded
              unelevated
              toggle-color="primary"
              color="white"
              text-color="grey-8"
              style="border: 1px solid #e0e0e0"
              :options="[
                { label: t('adminJobs.inspection.morningSlot'), value: '09:00:00' },
                { label: t('adminJobs.inspection.afternoonSlot'), value: '13:00:00' },
              ]"
            />
          </div>
        </div>

        <!-- Select Team vs Individuals Toggle -->
        <div class="q-mb-md">
          <div class="text-caption text-grey-7 text-weight-bold q-mb-xs field-label">
            {{ t('adminJobs.inspection.assignmentModeLabel') }}
          </div>
          <q-btn-toggle
            v-model="assignmentMode"
            spread
            no-caps
            rounded
            unelevated
            toggle-color="primary"
            color="white"
            text-color="grey-8"
            :options="[
              { label: t('adminJobs.inspection.assignToTeam'), value: 'team' },
              { label: t('adminJobs.inspection.assignToIndividual'), value: 'individual' },
            ]"
            class="q-mb-md border-grey"
            style="border: 1px solid #e0e0e0"
          />
        </div>

        <!-- Select Team -->
        <div v-if="assignmentMode === 'team'" class="q-mb-lg">
          <div class="text-caption text-grey-7 text-weight-bold q-mb-xs field-label">
            {{ t('adminJobs.inspection.selectTeamLabel') }}
          </div>
          <q-select
            borderless
            dense
            v-model="selectedTeam"
            :options="branchTeamOptions"
            :placeholder="t('adminJobs.inspection.searchTeamPlaceholder')"
            class="custom-select"
            popup-content-class="custom-dropdown-popup"
            emit-value
            map-options
          >
            <template v-slot:prepend>
              <q-icon name="groups" color="grey-6" size="20px" class="q-ml-sm" />
            </template>
          </q-select>
        </div>

        <!-- Build Inspection Team Field (Always show for additional inspectors, or primary if individual mode) -->
        <div class="q-mb-lg">
          <div class="text-caption text-grey-7 text-weight-bold q-mb-xs field-label">
            {{
              assignmentMode === 'team'
                ? t('adminJobs.inspection.additionalInspectorsLabel')
                : t('adminJobs.inspection.selectIndividualInspectorsLabel')
            }}
          </div>
          <q-select
            borderless
            dense
            multiple
            use-chips
            use-input
            v-model="selectedInspectors"
            :options="filteredInspectorOptions"
            :placeholder="t('adminJobs.inspection.searchInspectorsPlaceholder')"
            class="custom-select"
            @filter="filterInspectors"
            popup-content-class="custom-dropdown-popup"
          >
            <template v-slot:prepend>
              <q-icon name="person_search" color="grey-6" size="20px" class="q-ml-sm" />
            </template>
          </q-select>
          <div class="text-caption text-grey-5 q-mt-xs q-pl-sm font-sub">
            {{ t('adminJobs.inspection.startTypingHint') }}
          </div>
        </div>

        <!-- Dialog Actions -->
        <q-card-actions class="row q-col-gutter-x-md q-px-none q-pb-none q-mt-lg">
          <div class="col-6">
            <q-btn
              outline
              :label="t('adminJobs.inspection.cancel')"
              class="full-width cancel-btn"
              no-caps
              v-close-popup
            />
          </div>
          <div class="col-6">
            <q-btn
              unelevated
              :label="t('adminJobs.inspection.createRoundSubmit')"
              class="full-width submit-btn"
              no-caps
              :loading="isSubmittingRound"
              @click="submitCreateRound"
            />
          </div>
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- PDF Report View Dialog -->
    <q-dialog
      v-model="showReportDialog"
      maximized
      transition-show="slide-up"
      transition-hide="slide-down"
      @hide="initialReportStatus = null"
    >
      <q-card class="bg-grey-3 column">
        <q-toolbar class="bg-white text-dark shadow-2 z-top">
          <q-btn flat round dense icon="close" v-close-popup />
          <q-toolbar-title class="text-weight-bold" style="font-size: 16px">
            {{ t('adminJobs.inspection.reportPreviewTitle') }}
          </q-toolbar-title>
          <q-btn
            v-if="pdfReportRef?.canPrintInstead"
            flat
            dense
            no-caps
            color="primary"
            icon="print"
            class="q-mr-sm"
            :label="t('reports.defect.printInstead')"
            @click="pdfReportRef?.exportPdf(true)"
          />
          <q-btn
            unelevated
            color="primary"
            icon="download"
            :label="t('adminJobs.inspection.downloadPdf')"
            :type="pdfReportRef?.reportUrl ? 'a' : 'button'"
            :href="pdfReportRef?.reportUrl ?? undefined"
            target="_blank"
            rel="noopener"
            :disable="!pdfReportRef?.reportUrl && !pdfReportRef?.canClientExport"
            :loading="pdfReportRef?.isGenerating"
            @click="!pdfReportRef?.reportUrl && pdfReportRef?.exportPdf(true)"
          />
        </q-toolbar>

        <q-card-section class="col q-pa-none" style="overflow-y: auto; overflow-x: hidden">
          <DefectReport
            v-if="pdfDataLoaded && pdfRound"
            ref="pdfReportRef"
            :round="pdfRound"
            :defects="pdfDefects"
            :summaryItems="pdfSummaryItems"
            :check-freshness="true"
            :initial-report-status="initialReportStatus"
          />
        </q-card-section>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, nextTick, watch } from 'vue';
import { cacheKey, peekCache, setCache } from 'src/utils/responseCache';
import { useRoute, useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { formatThaiAddress } from 'src/utils/thaiAddress';
import { coordinatorOf } from 'src/utils/coordinator';
import { buildCustomerShareMessage } from 'src/utils/shareMessage';
import { api } from 'src/boot/axios';
import { isAxiosError } from 'axios';
import { useAuthStore } from '../stores/useAuth';
import { useInspectionStore } from '../stores/useInspection';
import { useUserStore } from '../stores/useUser';
import { useTeamStore } from '../stores/useTeam';
import { useWorkListStore } from '../stores/useWorkList';
import { createIconSpinner } from 'src/composables/useIconSpinner';
import { UserRole } from 'src/models';
import type { Defect, InspectionSummaryItem, InspectionRound, HousePlan } from 'src/models';
import DefectReport from '../components/DefectReport.vue';
import ConfirmActionDialog from '../components/ConfirmActionDialog.vue';
import UnapproveRoundDialog from '../components/UnapproveRoundDialog.vue';
import type { UnapproveDialogResult } from '../components/UnapproveRoundDialog.vue';
import CancelRoundDialog from '../components/CancelRoundDialog.vue';
import type { CancelRoundDialogResult } from '../components/CancelRoundDialog.vue';
import RoundApprovalHistory from '../components/RoundApprovalHistory.vue';
import PlanPositionDialog from '../components/PlanPositionDialog.vue';
import { useLocalizedField } from 'src/composables/useLocalizedField';
import { buildGoogleMapsUrl, parseCoordinate } from 'src/composables/useMapLocation';
import { useJobStatus, roundStatusCode, jobStatusCode } from 'src/composables/useJobStatus';

const { t, locale } = useI18n();
const { jobStatusLabel } = useJobStatus();
const { pickLocalized } = useLocalizedField();
const API_BASE_URL = import.meta.env.VITE_API_URL as string;

const getRoundStatusColor = (status: string) => {
  switch (status) {
    case 'COMPLETED':
      return 'green-2';
    case 'PENDING_APPROVAL':
      return 'orange-2';
    case 'CANCELLED':
      return 'red-2';
    case 'IN_PROGRESS':
    default:
      return 'blue-2';
  }
};

const getImageUrl = (path: string | null | undefined): string | null => {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  return `${API_BASE_URL}${path}`;
};

const isDefect = (type?: string) =>
  type === 'DEFECT_INSPECTION' || type === 'Defect' || type === 'ตรวจ Defect';
const isConstruction = (type?: string) =>
  type === 'CONSTRUCTION_INSPECTION' || type === 'Construction' || type === 'ตรวจก่อสร้าง';

interface AddressEntity {
  houseNumber?: string;
  floor?: string;
  soi?: string;
  subDistrict?: string;
  district?: string;
  province?: string;
  postalCode?: string;
}

interface JobApiResponse {
  jobId: number;
  branchId?: number | null;
  projectName: string;
  projectNameEn?: string | null;
  usableArea: number;
  projectImageUrl?: string;
  locationCoordinate?: string | null;
  inspectionType?: string;
  customer?: { fullName?: string; phoneNumber?: string; phoneNumber2?: string; phoneNumber3?: string; email?: string; email2?: string; email3?: string; lineId?: string };
  contractor?: { fullName?: string; phoneNumber?: string; email?: string; companyName?: string };
  createdBy?: { fullName?: string; phoneNumber?: string; email?: string; lineId?: string } | null;
  houseType?: { name?: string; nameEn?: string | null };
  address?: AddressEntity;
  createdAt?: string;
  status?: string;
  contractorProgress?: number;
  isReadyForRound2?: boolean;
  rounds?: {
    roundId: number;
    teamMembers?: {
      team?: { team_Id?: number };
    }[];
  }[];
}

interface RoundApiResponse {
  roundId: number;
  roundNumber: number;
  scheduledDate: string;
  isBackdated?: boolean;
  status: string;
  teamMember?: {
    inspector?: { fullName?: string };
  };
  teamMembers?: {
    inspector?: { fullName?: string };
    team?: { team_name?: string };
  }[];
  summaryCompletedAt?: string | null;
  defectCount?: number;
  openDefectCount?: number;
}

interface RoundView {
  id: number;
  roundNumber: number;
  date: string;
  isBackdated: boolean;
  status: string;
  statusKey: string;
  inspectors?: string[];
  summaryCompletedAt?: string | null | undefined;
  // defect ที่ยังไม่ verified — เป็น 0 แปลว่าอนุมัติรอบนี้แล้วงานจะถูกปิด
  openDefectCount: number;
}

interface ShareLinkResponse {
  token: string;
  url: string;
  role: string;
  expires_at: number | null;
  admin_controlled?: boolean;
  contractor_share_enabled?: boolean;
}

interface ContractorShareStatusResponse {
  has_contractor?: boolean;
  contractor_share_enabled: boolean;
  token: string | null;
}

type ShareLinkRole = 'customer' | 'contractor';

type AdminDefect = Defect & {
  inspector?: { id?: number; fullName?: string };
  round?: { roundId?: number };
};

interface TeamMemberChip {
  id: number;
  fullName: string;
}

const route = useRoute();
const router = useRouter();
const $q = useQuasar();
const userStore = useUserStore();
const workStore = useWorkListStore();
// ไอคอนเดียวกับปุ่ม "ตรวจบ้าน" ในหน้ารายการงานของ admin ให้สไตล์ตอนโหลดตรงกัน
const homeInspectionSpinner = createIconSpinner('search');
const pdfSpinner = createIconSpinner('picture_as_pdf');

const jobId = computed(() => Number(route.params.id));

const isLatestRoundNotCompleted = computed(() => {
  if (!inspectionRounds.value.length) return false;
  const latestRound = inspectionRounds.value[inspectionRounds.value.length - 1];
  if (!latestRound) return false;
  return latestRound?.statusKey !== 'APPROVED' && latestRound?.statusKey !== 'CANCELLED';
});
// งานปิดจริงต้องมีทั้ง job.status = Completed และรอบล่าสุดอนุมัติแล้ว (approveReport ตั้งสองอย่างนี้พร้อมกัน)
// กันข้อมูลเก่าที่ job ค้าง Completed ทั้งที่รอบล่าสุดยังรออนุมัติ ไม่ให้ขึ้นว่าปิดงานแล้ว
const isJobClosed = computed(
  () => jobData.value?.status === 'Completed' && !isLatestRoundNotCompleted.value,
);
const hasApprovedRound = computed(() =>
  inspectionRounds.value.some((r) => r.statusKey === 'APPROVED'),
);
const cannotCreateRound = computed(() => isJobClosed.value || isLatestRoundNotCompleted.value);

// ต้องตรงกับกฎฝั่ง backend (InspectionRoundsService.approveReport): defect ในรอบผ่านครบ = ปิดงาน
const roundClosesJob = (round: RoundView) =>
  round.statusKey === 'SUBMITTED' &&
  round.openDefectCount === 0 &&
  !isConstruction(jobData.value?.inspectionType);

const approveButtonLabel = (round: RoundView) => {
  if (round.statusKey === 'APPROVED') {
    const isLatestRound = inspectionRounds.value[inspectionRounds.value.length - 1]?.id === round.id;
    return isJobClosed.value && isLatestRound
      ? t('adminJobs.inspection.jobClosed')
      : t('adminJobs.inspection.approved');
  }
  return roundClosesJob(round)
    ? t('adminJobs.inspection.approveAndCloseJob')
    : t('adminJobs.inspection.approve');
};
const isLoading = ref(true);
const isSubmittingRound = ref(false);
const isApprovingRound = ref(false);
const jobData = ref<JobApiResponse | null>(null);
const jobTeamMembers = ref<TeamMemberChip[]>([]);
const selectedRound = ref<RoundView | null>(null);

const showReportDialog = ref(false);
const pdfDataLoaded = ref(false);
const pdfDefects = ref<AdminDefect[]>([]);
const pdfSummaryItems = ref<InspectionSummaryItem[]>([]);
const pdfReportRef = ref<InstanceType<typeof DefectReport> | null>(null);
const isGeneratingPdf = ref(false);
const pdfRound = ref<InspectionRound | null>(null);
const initialReportStatus = ref<{
  url: string | null;
  generatedAt?: string | null;
  isStale: boolean;
} | null>(null);

const customerShareUrl = ref('');
const shareCodeError = ref('');
const isRotatingCustomer = ref(false);
// ผลการคัดลอกแสดงข้างปุ่มแทน toast (toast ปิดทั้งแอป)
const copyFeedback = ref<{ key: 'link' | 'message'; ok: boolean } | null>(null);
let copyFeedbackTimer: ReturnType<typeof setTimeout> | undefined;
const contractorShareUrl = ref('');
const contractorShareEnabled = ref(false);
// ลิงก์ผู้รับเหมาออกได้เมื่อมีผู้รับเหมาของงานแล้วเท่านั้น (backend บังคับด้วย)
const hasContractor = ref(false);
watch(
  () => jobData.value?.contractor,
  (contractor) => {
    if (jobData.value) hasContractor.value = !!contractor;
  },
  { immediate: true },
);
const isCopyingContractor = ref(false);
const isRevokingContractor = ref(false);

function buildShareUrl(role: ShareLinkRole, token: string) {
  const base = window.location.origin.replace(/\/$/, '');
  const path = role === 'customer' ? `/view/prj-${jobId.value}` : `/fix/prj-${jobId.value}-con`;
  return `${base}/#${path}?token=${encodeURIComponent(token)}`;
}

async function fetchShareLink(role: ShareLinkRole): Promise<ShareLinkResponse> {
  const { data } = await api.get<ShareLinkResponse>('/auth/generate-link', {
    params: { project_id: jobId.value, role },
  });
  return data;
}

async function fetchContractorShareStatus() {
  const { data } = await api.get<ContractorShareStatusResponse>(
    `/inspection-jobs/${jobId.value}/contractor-share`,
  );
  hasContractor.value = data.has_contractor ?? hasContractor.value;
  contractorShareEnabled.value = data.contractor_share_enabled;
  contractorShareUrl.value =
    data.contractor_share_enabled && data.token ? buildShareUrl('contractor', data.token) : '';
}

function cleanShareField(value: string | null | undefined) {
  const v = value?.trim();
  return v && v !== '-' ? v : '';
}

const customerShareMessage = computed(() =>
  buildCustomerShareMessage({
    customerName: cleanShareField(jobData.value?.customer?.fullName),
    projectName: cleanShareField(jobData.value?.projectName),
    roundNumber: inspectionRounds.value.at(-1)?.roundNumber ?? null,
    url: customerShareUrl.value,
  }),
);

const lineShareHref = computed(
  () => `https://line.me/R/share?text=${encodeURIComponent(customerShareMessage.value)}`,
);

async function requestCustomerShareCode(rotate: boolean) {
  const { data } = await api.post<{ code: string }>(`/auth/share-code/${jobId.value}`, { rotate });
  customerShareUrl.value = `${window.location.origin.replace(/\/$/, '')}/#/s/${data.code}`;
  shareCodeError.value = '';
}

async function loadShareLinks() {
  try {
    await requestCustomerShareCode(false);
  } catch (error) {
    console.error('Failed to load customer share code:', error);
    shareCodeError.value = t('adminJobs.inspection.shareCodeFailed');
  }
  try {
    await fetchContractorShareStatus();
  } catch (error) {
    console.error('Failed to load share links:', error);
  }
}

function legacyCopy(text: string): boolean {
  const el = document.createElement('textarea');
  el.value = text;
  el.setAttribute('readonly', '');
  el.style.position = 'fixed';
  el.style.top = '0';
  el.style.opacity = '0';
  document.body.appendChild(el);
  el.select();
  el.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(el);
  return ok;
}

function showCopyFeedback(key: 'link' | 'message', ok: boolean) {
  copyFeedback.value = { key, ok };
  clearTimeout(copyFeedbackTimer);
  copyFeedbackTimer = setTimeout(() => {
    copyFeedback.value = null;
  }, 2000);
}

// เรียก clipboard ทันทีใน click handler (ห้ามมี await ก่อนหน้า ไม่งั้น iOS ตัด user gesture)
function copyCustomerText(key: 'link' | 'message', text: string) {
  if (!text) return;
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(
      () => showCopyFeedback(key, true),
      () => showCopyFeedback(key, legacyCopy(text)),
    );
    return;
  }
  showCopyFeedback(key, legacyCopy(text));
}

function confirmRotateCustomerLink() {
  $q.dialog({
    title: t('adminJobs.inspection.rotateLinkTitle'),
    message: t('adminJobs.inspection.rotateLinkMessage'),
    ok: { label: t('adminJobs.inspection.rotateLink'), color: 'negative' },
    cancel: { label: t('adminJobs.inspection.cancel'), flat: true, color: 'grey-7' },
    persistent: true,
  }).onOk(() => {
    void rotateCustomerLink();
  });
}

async function rotateCustomerLink() {
  isRotatingCustomer.value = true;
  try {
    await requestCustomerShareCode(true);
  } catch (error) {
    console.error('Failed to rotate customer share code:', error);
    shareCodeError.value = t('adminJobs.inspection.shareCodeFailed');
  } finally {
    isRotatingCustomer.value = false;
  }
}

async function copyShareLink(role: ShareLinkRole) {
  if (!hasContractor.value) {
    $q.notify({
      message: t('adminJobs.inspection.contractorRequiredForLink'),
      color: 'warning',
      icon: 'info',
      position: 'top',
    });
    return;
  }

  isCopyingContractor.value = true;

  try {
    const link = await fetchShareLink(role);
    const url = buildShareUrl(role, link.token);

    contractorShareUrl.value = url;
    contractorShareEnabled.value = link.contractor_share_enabled ?? true;

    await navigator.clipboard.writeText(url);

    $q.notify({
      message: t('adminJobs.inspection.copyLinkContractorSuccess'),
      color: 'positive',
      icon: 'content_copy',
      position: 'top',
    });
  } catch (error) {
    console.error('Failed to copy share link:', error);
    $q.notify({
      message: t('adminJobs.inspection.copyLinkFailed'),
      color: 'negative',
      icon: 'error',
      position: 'top',
    });
  } finally {
    isCopyingContractor.value = false;
  }
}

function confirmRevokeContractorLink() {
  $q.dialog({
    title: t('adminJobs.inspection.revokeContractorLinkTitle'),
    message: t('adminJobs.inspection.revokeContractorLinkMessage'),
    ok: { label: t('adminJobs.inspection.revokeLink'), color: 'negative' },
    cancel: { label: t('adminJobs.inspection.cancel'), flat: true, color: 'grey-7' },
    persistent: true,
  }).onOk(() => {
    void revokeContractorLink();
  });
}

async function revokeContractorLink() {
  isRevokingContractor.value = true;
  try {
    await api.patch(`/inspection-jobs/${jobId.value}/contractor-share/revoke`);
    contractorShareEnabled.value = false;
    contractorShareUrl.value = '';

    $q.notify({
      message: t('adminJobs.inspection.revokeContractorLinkSuccess'),
      color: 'positive',
      icon: 'link_off',
      position: 'top',
    });
  } catch (error) {
    console.error('Failed to revoke contractor link:', error);
    $q.notify({
      message: t('adminJobs.inspection.revokeContractorLinkFailed'),
      color: 'negative',
      icon: 'error',
      position: 'top',
    });
  } finally {
    isRevokingContractor.value = false;
  }
}

// Grouping and Pagination State

const formatRoundDate = (dateStr: string) => {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;

  const formattedDate = date.toLocaleDateString(locale.value, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Bangkok',
  });

  const hour = date.getHours();
  if (hour === 9) {
    return `${formattedDate} 09:00-12:00 (${t('adminJobs.inspection.morningRoundSuffix')})`;
  } else if (hour === 13) {
    return `${formattedDate} 13:00-16:00 (${t('adminJobs.inspection.afternoonRoundSuffix')})`;
  }

  return formattedDate;
};

const mapRoundToView = (round: RoundApiResponse) => {
  let inspectors: string[] = [];

  if (round.teamMembers && round.teamMembers.length > 0) {
    inspectors = round.teamMembers.map((member) => {
      if (member.team?.team_name) {
        return `[${t('adminJobs.inspection.teamTag')}] ${member.team.team_name}`;
      } else if (member.inspector?.fullName) {
        return member.inspector.fullName;
      }
      return t('adminJobs.inspection.nameNotSpecified');
    });
  } else if (round.teamMember?.inspector?.fullName) {
    // Fallback for old data structure if any
    inspectors = [round.teamMember.inspector.fullName];
  } else if (jobTeamMembers.value.length > 0) {
    inspectors = jobTeamMembers.value.map((m) => m.fullName);
  } else {
    inspectors = [t('adminJobs.inspection.notSpecified')];
  }

  return {
    id: round.roundId,
    roundNumber: round.roundNumber,
    date: formatRoundDate(round.scheduledDate),
    isBackdated: round.isBackdated ?? false,
    status: roundStatusCode(round.status),
    statusKey: round.status,
    inspectors,
    summaryCompletedAt: round.summaryCompletedAt,
    openDefectCount: round.openDefectCount ?? 0,
  };
};

const housePlans = ref<HousePlan[]>([]);

async function fetchJobDetails() {
  jobData.value = await workStore.fetchJobById<JobApiResponse>(jobId.value);
}

async function fetchHousePlans() {
  try {
    const { data } = await api.get<HousePlan[]>(`/inspection-jobs/${jobId.value}/house-plans`);
    housePlans.value = data;
  } catch (error) {
    console.error('Failed to fetch house plans', error);
  }
}

async function fetchTeamMembers() {
  const { data } = await api.get<TeamMemberChip[]>(`/assignments/job/${jobId.value}`);
  jobTeamMembers.value = data;
}

async function fetchRounds() {
  const { data } = await api.get<RoundApiResponse[]>(`/daily-reports/${jobId.value}/rounds`);
  return data;
}

function applyRounds(rounds: RoundApiResponse[]) {
  inspectionRounds.value = rounds.map(mapRoundToView);
}

// ภาพรวมของหน้านี้ตอนโหลดครั้งล่าสุด — เปิดงานเดิมซ้ำ (กดเข้า/ย้อนกลับ) จะโชว์ของเดิมทันทีแล้วรีเฟรชเบื้องหลัง
interface PageSnapshot {
  job: JobApiResponse | null;
  team: TeamMemberChip[];
  plans: HousePlan[];
  rounds: RoundApiResponse[];
}
const pageCacheKey = computed(() => cacheKey(`admin-job-ins:${jobId.value}`));

async function loadPageData() {
  const snapshot = peekCache<PageSnapshot>(pageCacheKey.value);
  if (snapshot) {
    jobData.value = snapshot.job;
    jobTeamMembers.value = snapshot.team;
    housePlans.value = snapshot.plans;
    applyRounds(snapshot.rounds);
    isLoading.value = false;
  } else {
    isLoading.value = true;
  }
  try {
    // fetchRounds ไม่ได้ใช้ผลของสี่ตัวแรก จึงยิงพร้อมกันได้ ไม่ต้องรอเป็นรอบที่สอง
    const [, , , , rounds] = await Promise.all([
      fetchJobDetails(),
      fetchTeamMembers(),
      fetchHousePlans(),
      teamStore.fetchAllTeams(), // ดึงข้อมูลทีมทั้งหมดไว้กรองตามสาขาของงาน
      fetchRounds(),
    ]);
    applyRounds(rounds);
    setCache<PageSnapshot>(pageCacheKey.value, {
      job: jobData.value,
      team: jobTeamMembers.value,
      plans: housePlans.value,
      rounds,
    });

    // สองอย่างนี้ไม่ได้ใช้ตอน render การ์ดรอบตรวจ (users = ตัวเลือกผู้ตรวจใน dialog สร้างรอบ,
    // share links = การ์ดด้านล่าง) ปล่อยโหลดเบื้องหลังเพื่อไม่ให้ค้าง spinner ตอนกดย้อนกลับเข้าหน้านี้
    if (userStore.users.length === 0) {
      void userStore.fetchUsers().catch((err) => {
        console.warn('Failed to fetch users for inspector picker:', err);
      });
    }
    void loadShareLinks();
  } catch (error) {
    console.error('Failed to load job detail:', error);
    $q.notify({
      message: t('adminJobs.inspection.loadJobDataFailed'),
      color: 'negative',
      icon: 'error',
      position: 'top',
    });
  } finally {
    isLoading.value = false;
  }
}

// เข้ามาจากการแจ้งเตือน "รออนุมัติ" (มี roundId ใน query) — เลื่อนไปที่การ์ดของรอบนั้นให้เลย
async function scrollToNotifiedRound() {
  const targetRoundId = Number(route.query.roundId);
  if (!targetRoundId) return;

  await nextTick();
  document
    .getElementById(`round-card-${targetRoundId}`)
    ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

const showPlanDialog = ref(false);

const viewPlan = () => {
  showPlanDialog.value = true;
};

onMounted(() => {
  // มีข้อมูลเดิมให้โชว์แล้ว → ไม่ต้องบังด้วย spinner เต็มจอ
  if (peekCache(pageCacheKey.value) === undefined) {
    $q.loading.show({
      spinner: homeInspectionSpinner,
      spinnerColor: 'primary',
      spinnerSize: 70,
      backgroundColor: 'white',
    });
  }
  void loadPageData().finally(() => {
    $q.loading.hide();
    void scrollToNotifiedRound();
  });
});

const job = computed(() => {
  const data = jobData.value;
  if (!data) {
    return {
      projectName: '-',
      projectNameEn: '',
      inspectionType: '',
      houseType: '-',
      area: '-',
      appointmentDate: '-',
      address: '-',
      customerName: '-',
      customerPhone: '-',
      customerPhone2: '',
      customerPhone3: '',
      customerEmail: '-',
      customerEmail2: '',
      customerEmail3: '',
      coordName: '-',
      coordPhone: '-',
      coordEmail: '-',
      coordLine: '-',
      housePlanImage: null as string | null,
      projectImage: null as string | null,
      status: '-',
      statusKey: '',
      contractorProgress: 0,
      isReadyForRound2: false,
    };
  }

  const formatAddressStr = (addr?: AddressEntity) => {
    if (!addr) return '-';

    const parts = [];
    if (addr.houseNumber) parts.push(t('common.address.houseNumber', { value: addr.houseNumber }));
    if (addr.floor && addr.floor !== '-' && addr.floor !== '') parts.push(t('common.address.floor', { value: addr.floor }));
    if (addr.soi && addr.soi !== '-' && addr.soi !== '') parts.push(t('common.address.soi', { value: addr.soi }));
    const regionText = formatThaiAddress(addr, { locale: locale.value, includeSoi: false });
    if (regionText) parts.push(regionText);

    return parts.length > 0 ? parts.join(' ') : '-';
  };

  const latestRound = inspectionRounds.value[inspectionRounds.value.length - 1];

  return {
    projectName: data.projectName || '-',
    projectNameEn: data.projectNameEn || '',
    inspectionType: data.inspectionType || '',
    houseType: pickLocalized(data.houseType?.name, data.houseType?.nameEn) || '-',
    area: data.usableArea?.toString() || '-',
    appointmentDate:
      latestRound?.date ||
      (data.createdAt ? new Date(data.createdAt).toLocaleDateString(locale.value) : '-'),
    address: formatAddressStr(data.address),
    customerName: data.customer?.fullName || '-',
    customerPhone: data.customer?.phoneNumber || '-',
    customerPhone2: data.customer?.phoneNumber2 || '',
    customerPhone3: data.customer?.phoneNumber3 || '',
    customerEmail: data.customer?.email || '-',
    customerEmail2: data.customer?.email2 || '-',
    customerEmail3: data.customer?.email3 || '-',
    coordName: coordinatorOf(data.contractor).name,
    coordPhone: coordinatorOf(data.contractor).phone,
    coordEmail: data.contractor?.email || '-',
    coordLine: data.contractor?.companyName || '-',
    housePlanImage: housePlans.value[0] ? getImageUrl(housePlans.value[0].imageUrl) : null,
    projectImage: getImageUrl(data.projectImageUrl),
    status: isJobClosed.value
      ? 'COMPLETED'
      : (jobStatusCode(data.status) || 'IN_PROGRESS'),
    statusKey: data.status === 'Active' ? 'in_progress' : 'waiting',
    roundNumber: isJobClosed.value ? (latestRound?.roundNumber ?? null) : null,
    contractorProgress: data.contractorProgress || 0,
    isReadyForRound2: data.isReadyForRound2 || false,
  };
});

// Reactive inspection rounds
const inspectionRounds = ref<RoundView[]>([]);

const goBack = async () => {
  await router.push('/admin/work');
};

const goToSummaryReport = (round: { id: number } | null | undefined) => {
  if (!round?.id) return;
  void router.push(`/admin/report/${round.id}`);
};

// ใช้หน้าตรวจชุดเดียวกับ inspector แต่คนละ route tree (ดู useInspectionRoutes)
// แอดมินยังเพิ่ม/ลบ/แก้ defect ได้จนกว่าจะกดอนุมัติ — inspector หมดสิทธิ์ตั้งแต่ยื่นอนุมัติ
const goToRoundDefects = (round: RoundView) => {
  void router.push(`/admin/inspection/${round.id}`);
};

const onApproveRound = (round: RoundView) => {
  selectedRound.value = round;
  confirmApproveRound();
};

async function handleViewReport(round: RoundView) {
  if (!round.summaryCompletedAt) {
    $q.notify({ type: 'warning', message: t('adminJobs.inspection.summarizeReportFirst') });
    return;
  }
  isGeneratingPdf.value = true;
  initialReportStatus.value = null;
  $q.loading.show({
    spinner: pdfSpinner,
    spinnerColor: 'primary',
    spinnerSize: 70,
    backgroundColor: 'white',
  });
  try {
    const [roundRes, defectsRes, summaryRes, reportStatus] = await Promise.all([
      api.get(`/inspection-rounds/${round.id}`),
      api.get(`/defects/round/${round.id}`),
      api.get(`/inspection-summary-items/round/${round.id}`),
      api
        .get<{ url: string | null; generatedAt?: string | null; isStale: boolean }>(
          `/inspection-rounds/${round.id}/report`,
          { params: { lang: locale.value } },
        )
        .then((res) => res.data)
        .catch(() => null),
    ]);
    pdfRound.value = roundRes.data;
    pdfDefects.value = defectsRes.data;
    pdfSummaryItems.value = summaryRes.data;
    initialReportStatus.value = reportStatus;
    pdfDataLoaded.value = true;
    showReportDialog.value = true;
  } catch (error) {
    console.error('Error generating report:', error);
    $q.notify({ color: 'negative', message: t('adminJobs.inspection.fetchReportDataFailed') });
  } finally {
    $q.loading.hide();
    isGeneratingPdf.value = false;
  }
}

const onEdit = async () => {
  await router.push(`/admin/work/create?editId=${jobId.value}`);
};

const openGoogleMaps = () => {
  if (!jobData.value) return;

  // ถ้าปักหมุดไว้ ให้ไปที่พิกัดนั้นตรงๆ
  const pinned = parseCoordinate(jobData.value.locationCoordinate);
  if (pinned) {
    window.open(buildGoogleMapsUrl(pinned), '_blank');
    return;
  }

  const projectName = jobData.value.projectName || '';
  const addr = jobData.value.address;

  const addressParts = [
    projectName,
    addr?.houseNumber ? `เลขที่ ${addr.houseNumber}` : '',
    addr?.floor && addr.floor !== '-' ? `ชั้น ${addr.floor}` : '',
    addr ? formatThaiAddress(addr, { locale: locale.value, includeSoi: false }) : '',
  ];

  const searchQuery = addressParts.filter(Boolean).join(' ');

  if (searchQuery.trim() && (projectName || addr?.province)) {
    const encodedQuery = encodeURIComponent(searchQuery);
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodedQuery}`;
    window.open(mapsUrl, '_blank');
  } else {
    $q.notify({
      message: t('adminJobs.inspection.noAddressForMapSearch'),
      color: 'warning',
      position: 'top',
      icon: 'warning',
    });
  }
};

const showImageDialog = ref(false);
const currentImageUrl = ref('');

const viewProjectImage = () => {
  if (job.value.projectImage) {
    currentImageUrl.value = job.value.projectImage;
    showImageDialog.value = true;
  }
};

function confirmApproveRound() {
  if (!selectedRound.value) return;
  const closesJob = roundClosesJob(selectedRound.value);
  const messageParams = { number: selectedRound.value.roundNumber };

  // ใช้ dialog ชุดเดียวกับ "บันทึกการแก้ไขการตรวจ" / "บันทึกรายงาน" (InspectionPage, InspectionReportPage)
  $q.dialog({
    component: ConfirmActionDialog,
    componentProps: {
      title: closesJob
        ? t('adminJobs.inspection.confirmCloseJobTitle')
        : t('adminJobs.inspection.confirmApproveTitle'),
      message: closesJob
        ? t('adminJobs.inspection.confirmCloseJobMessage', messageParams)
        : t('adminJobs.inspection.confirmApproveMessage', messageParams),
      icon: '',
      color: 'positive',
      confirmLabel: closesJob
        ? t('adminJobs.inspection.approveAndCloseJob')
        : t('adminJobs.inspection.approve'),
      cancelLabel: t('adminJobs.inspection.cancel'),
    },
  }).onOk(() => {
    void approveSelectedRound();
  });
}

async function approveSelectedRound() {
  if (!selectedRound.value) return;

  isApprovingRound.value = true;
  try {
    await api.patch(`/inspection-rounds/${selectedRound.value.id}/approve`);
    const rounds = await fetchRounds();
    applyRounds(rounds);
    await fetchJobDetails(); // Fetch job details to update job status
    const updatedRound = inspectionRounds.value.find(
      (round) => round.id === selectedRound.value?.id,
    );
    selectedRound.value = updatedRound ?? null;
    approvalHistoryRefreshKey.value += 1;
    unapproveFeedback.value = null;

    $q.notify({
      message: isJobClosed.value
        ? t('adminJobs.inspection.closeJobSuccess')
        : t('adminJobs.inspection.approveRoundSuccess'),
      color: 'positive',
      icon: 'verified',
      position: 'top',
    });
  } catch (error) {
    console.error('Failed to approve round:', error);
    $q.notify({
      message: t('adminJobs.inspection.approveRoundFailed'),
      color: 'negative',
      icon: 'error',
      position: 'top',
    });
  } finally {
    isApprovingRound.value = false;
  }
}

const authStore = useAuthStore();
const inspectionStore = useInspectionStore();
const isAdminRole = computed(() => {
  const role = authStore.currentUser?.role;
  return role === UserRole.ADMIN || role === UserRole.SUPER_ADMIN;
});
const isUnapprovingRound = ref(false);
const unapprovingRoundId = ref<number | null>(null);
const unapproveFeedback = ref<{ roundId: number } | null>(null);
const approvalHistoryRefreshKey = ref(0);

interface UnapprovePreviewResponse {
  canUnapprove: boolean;
  blockReason: string | null;
  contractorRepairedAfterApprovalCount: number;
  unapproveCount: number;
  willReopenJob: boolean;
}

async function onUnapproveRound(round: RoundView) {
  isUnapprovingRound.value = true;
  unapprovingRoundId.value = round.id;
  try {
    const previewRes = await api.get<UnapprovePreviewResponse>(
      `/inspection-rounds/${round.id}/unapprove-preview`,
    );
    const preview = previewRes.data;
    if (!preview.canUnapprove) {
      $q.notify({
        message: preview.blockReason || t('adminJobs.unapprove.previewFailedError'),
        color: 'negative',
        icon: 'error',
        position: 'top',
      });
      return;
    }

    $q.dialog({
      component: UnapproveRoundDialog,
      componentProps: {
        roundNumber: round.roundNumber,
        willReopenJob: preview.willReopenJob,
        contractorRepairedAfterApprovalCount: preview.contractorRepairedAfterApprovalCount,
      },
    }).onOk((payload: UnapproveDialogResult) => {
      void executeUnapproveRound(round, payload);
    });
  } catch (error) {
    const message =
      (isAxiosError(error) && (error.response?.data as { message?: string } | undefined)?.message) ||
      t('adminJobs.unapprove.previewFailedError');
    $q.notify({
      message,
      color: 'negative',
      icon: 'error',
      position: 'top',
    });
  } finally {
    isUnapprovingRound.value = false;
    unapprovingRoundId.value = null;
  }
}

async function executeUnapproveRound(round: RoundView, payload: UnapproveDialogResult) {
  isUnapprovingRound.value = true;
  unapprovingRoundId.value = round.id;
  try {
    await api.patch(`/inspection-rounds/${round.id}/unapprove`, payload);
    const rounds = await fetchRounds();
    applyRounds(rounds);
    await fetchJobDetails();
    // บังคับรีเฟรช cache ของรอบนี้เพื่อให้ useRoundLock ปลดล็อกหน้าแก้ไขทันที
    await inspectionStore.getRound(round.id, { fresh: true }).catch(() => undefined);
    approvalHistoryRefreshKey.value += 1;
    unapproveFeedback.value = { roundId: round.id };
  } catch (error) {
    const message =
      (isAxiosError(error) && (error.response?.data as { message?: string } | undefined)?.message) ||
      t('adminJobs.unapprove.failedError');
    $q.notify({
      message,
      color: 'negative',
      icon: 'error',
      position: 'top',
    });
  } finally {
    isUnapprovingRound.value = false;
    unapprovingRoundId.value = null;
  }
}

const isCancellingRound = ref(false);
const cancellingRoundId = ref<number | null>(null);
const cancelFeedback = ref<{ roundId: number } | null>(null);

interface CancelRoundPreviewResponse {
  canCancel: boolean;
  blockReason: string | null;
  isSubmitted: boolean;
  hasInspectionData: boolean;
  defectCount: number;
  scheduledDate: string | null;
}

async function onCancelRound(round: RoundView) {
  isCancellingRound.value = true;
  cancellingRoundId.value = round.id;
  try {
    const previewRes = await api.get<CancelRoundPreviewResponse>(
      `/inspection-rounds/${round.id}/cancel-preview`,
    );
    const preview = previewRes.data;
    if (!preview.canCancel) {
      $q.notify({
        message: preview.blockReason || t('adminJobs.cancelRound.previewFailedError'),
        color: 'negative',
        icon: 'error',
        position: 'top',
      });
      return;
    }

    $q.dialog({
      component: CancelRoundDialog,
      componentProps: {
        roundNumber: round.roundNumber,
        scheduledDateText: round.date,
        isSubmitted: preview.isSubmitted,
        hasInspectionData: preview.hasInspectionData,
        defectCount: preview.defectCount,
      },
    }).onOk((payload: CancelRoundDialogResult) => {
      void executeCancelRound(round, payload);
    });
  } catch (error) {
    const message =
      (isAxiosError(error) && (error.response?.data as { message?: string } | undefined)?.message) ||
      t('adminJobs.cancelRound.previewFailedError');
    $q.notify({
      message,
      color: 'negative',
      icon: 'error',
      position: 'top',
    });
  } finally {
    isCancellingRound.value = false;
    cancellingRoundId.value = null;
  }
}

async function executeCancelRound(round: RoundView, payload: CancelRoundDialogResult) {
  isCancellingRound.value = true;
  cancellingRoundId.value = round.id;
  try {
    await api.patch(`/inspection-rounds/${round.id}/cancel`, payload);
    const rounds = await fetchRounds();
    applyRounds(rounds);
    await fetchJobDetails();
    // บังคับรีเฟรช cache ของรอบนี้เพื่อให้ useRoundLock ล็อกหน้าแก้ไขทันที
    await inspectionStore.getRound(round.id, { fresh: true }).catch(() => undefined);
    approvalHistoryRefreshKey.value += 1;
    unapproveFeedback.value = null;
    cancelFeedback.value = { roundId: round.id };
  } catch (error) {
    const message =
      (isAxiosError(error) && (error.response?.data as { message?: string } | undefined)?.message) ||
      t('adminJobs.cancelRound.failedError');
    $q.notify({
      message,
      color: 'negative',
      icon: 'error',
      position: 'top',
    });
  } finally {
    isCancellingRound.value = false;
    cancellingRoundId.value = null;
  }
}

// Dialog form state
const showCreateRoundDialog = ref(false);
const scheduledDate = ref('');
const showDatePicker = ref(false);
const timeInput = ref('09:00:00');

const isBackdated = ref(false);
const roundDateError = ref('');

const todayDateString = (sep: '/' | '-') => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return [year, month, day].join(sep);
};

const dateOptions = (dateStr: string) => {
  const todayStr = todayDateString('/');
  return isBackdated.value ? dateStr <= todayStr : dateStr >= todayStr;
};

// ล้างวันที่ที่เลือกไว้ ถ้าหลังสลับ checkbox แล้วใช้ไม่ได้
const onBackdatedToggle = () => {
  roundDateError.value = '';
  if (scheduledDate.value && !dateOptions(scheduledDate.value.replace(/-/g, '/'))) {
    scheduledDate.value = '';
  }
};
const assignmentMode = ref<'team' | 'individual'>('team');
const selectedTeam = ref<number | null>(null);
const selectedInspectors = ref<{ label: string; value: number }[]>([]);

const teamStore = useTeamStore();

// ทีมที่เลือกได้ต้องอยู่สาขาเดียวกับงาน (งานที่ไม่ระบุสาขาเลือกได้ทุกทีม)
const branchTeamOptions = computed(() => {
  const jobBranchId = jobData.value?.branchId ?? null;
  return teamStore.allTeams
    .filter(
      (team) =>
        jobBranchId === null || team.branchId === jobBranchId || team.team_Id === selectedTeam.value,
    )
    .map((team) => ({ label: team.team_name, value: team.team_Id }));
});

// Predefined inspector options list
const inspectorOptions = computed(() => {
  const storeInspectors = userStore.users
    .filter((u) => u.role === 'inspector' || String(u.role).toLowerCase() === 'inspector')
    .map((u) => ({
      label: u.fullName,
      value: u.id,
    }));

  if (storeInspectors.length > 0) {
    return storeInspectors;
  }

  const assignedInspectors = jobTeamMembers.value.map((m) => ({
    label: m.fullName,
    value: m.id,
  }));

  return assignedInspectors;
});

const filteredInspectorOptions = ref<{ label: string; value: number }[]>([]);

const filterInspectors = (val: string, update: (callback: () => void) => void) => {
  update(() => {
    const needle = val.toLowerCase().trim();
    if (!needle) {
      filteredInspectorOptions.value = inspectorOptions.value;
    } else {
      filteredInspectorOptions.value = inspectorOptions.value.filter(
        (v) => v.label.toLowerCase().indexOf(needle) > -1,
      );
    }
  });
};

const formatDateDisplay = (dateStr: string) => {
  if (!dateStr) return '';
  const [datePart = '', timePart = ''] = dateStr.split(' ');
  if (!datePart) return dateStr;
  const parts = datePart.replace(/\//g, '-').split('-');
  if (parts.length !== 3) return dateStr;
  const [year, month, day] = parts;
  return `${month}/${day}/${year}` + (timePart ? ` ${timePart}` : '');
};

const onCreateRound = () => {
  openCreateRoundDialog();
};

const openCreateRoundDialog = () => {
  scheduledDate.value = '';
  isBackdated.value = false;
  roundDateError.value = '';
  timeInput.value = '09:00:00';
  selectedInspectors.value = [];

  // Try to pre-fill from latest round if it exists
  const latestRoundRaw = jobData.value?.rounds?.sort(
    (a: { roundId: number }, b: { roundId: number }) => b.roundId - a.roundId,
  )[0];
  if (latestRoundRaw && latestRoundRaw.teamMembers && latestRoundRaw.teamMembers.length > 0) {
    const teamMember = latestRoundRaw.teamMembers[0];
    if (teamMember && teamMember.team && teamMember.team.team_Id) {
      assignmentMode.value = 'team';
      selectedTeam.value = teamMember.team.team_Id;
    } else {
      assignmentMode.value = 'individual';
      selectedTeam.value = null;
    }
  } else {
    assignmentMode.value = 'team';
    selectedTeam.value = null;
  }

  showCreateRoundDialog.value = true;
};

// 400 จาก backend (วันที่ไม่ตรงกับโหมดย้อนหลัง) แสดงใต้ช่องวันที่
const extractRoundDateError = (error: unknown): string => {
  const res = (error as { response?: { status?: number; data?: { message?: string | string[] } } })
    .response;
  if (res?.status !== 400) return '';
  const message = res.data?.message;
  return (Array.isArray(message) ? message[0] : message) ?? '';
};

const submitCreateRound = async () => {
  if (!scheduledDate.value) {
    $q.notify({
      message: t('adminJobs.inspection.selectDateRequired'),
      color: 'warning',
      icon: 'warning',
      position: 'top',
    });
    return;
  }

  if (
    assignmentMode.value === 'team' &&
    !selectedTeam.value &&
    selectedInspectors.value.length === 0
  ) {
    $q.notify({
      message: t('adminJobs.inspection.selectTeamOrInspectorRequired'),
      color: 'warning',
      icon: 'warning',
      position: 'top',
    });
    return;
  }

  if (assignmentMode.value === 'individual' && selectedInspectors.value.length === 0) {
    $q.notify({
      message: t('adminJobs.inspection.selectInspectorRequired'),
      color: 'warning',
      icon: 'warning',
      position: 'top',
    });
    return;
  }

  roundDateError.value = '';
  isSubmittingRound.value = true;
  try {
    // 1. สร้างรอบการตรวจ โดยอิงจากโหมด
    interface RoundPayload {
      scheduledDate: string;
      isBackdated: boolean;
      status: string;
      teamId?: number;
      inspectorId?: number;
    }

    const roundPayload: RoundPayload = {
      scheduledDate: timeInput.value
        ? `${scheduledDate.value} ${timeInput.value}`
        : scheduledDate.value,
      isBackdated: isBackdated.value,
      status: 'SCHEDULED',
    };

    if (assignmentMode.value === 'team' && selectedTeam.value) {
      roundPayload.teamId = selectedTeam.value;
    } else if (selectedInspectors.value.length > 0) {
      // ถ้าไม่มีทีมให้เอาคนแรกเป็นตัวแทนสร้างรอบ
      const firstInspector = selectedInspectors.value[0];
      if (firstInspector) {
        roundPayload.inspectorId = firstInspector.value;
      }
    }

    const { data: createdRound } = await api.post(
      `/daily-reports/${jobId.value}/rounds`,
      roundPayload,
    );

    // 2. สำหรับคนที่เหลือ ให้ยิงเข้า /assignments พร้อม roundId ของรอบที่เพิ่งสร้าง
    // เพื่อผูกสิทธิ์เฉพาะรอบนี้ ไม่ปลดล็อกทั้ง job
    let extraInspectors = selectedInspectors.value;
    if (
      assignmentMode.value === 'individual' ||
      (!selectedTeam.value && assignmentMode.value === 'team')
    ) {
      // ตัดคนแรกออก เพราะถูกส่งไปสร้างรอบแล้ว
      extraInspectors = selectedInspectors.value.slice(1);
    }

    for (const inspector of extraInspectors) {
      await api.post('/assignments', {
        jobId: jobId.value,
        inspectorId: inspector.value,
        roundId: createdRound.roundId,
      });
    }

    await fetchTeamMembers();
    const rounds = await fetchRounds();
    applyRounds(rounds);
    await fetchJobDetails();

    const latestRound = inspectionRounds.value[inspectionRounds.value.length - 1];
    $q.notify({
      message: t('adminJobs.inspection.createRoundSuccess', {
        number: latestRound?.roundNumber ?? '',
      }),
      color: 'positive',
      icon: 'check_circle',
      position: 'top',
    });

    showCreateRoundDialog.value = false;
  } catch (error) {
    console.error('Failed to create round:', error);
    const dateMessage = extractRoundDateError(error);
    if (dateMessage) {
      roundDateError.value = dateMessage;
      return;
    }
    $q.notify({
      message: t('adminJobs.inspection.createRoundFailed'),
      color: 'negative',
      icon: 'error',
      position: 'top',
    });
  } finally {
    isSubmittingRound.value = false;
  }
};
</script>

<style scoped>
.detail-content {
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.type-badge {
  font-weight: 700;
  font-size: 12.5px;
  border-radius: 24px;
}

.status-badge {
  font-weight: 700;
  font-size: 12.5px;
  padding: 6px 14px;
  border-radius: 24px;
  border: 1px solid rgba(255, 255, 255, 0.4);
  letter-spacing: 0.2px;
  white-space: nowrap;
}

.header-bar {
  position: sticky;
  top: 0;
  z-index: 100;
}

.job-back-icon {
  position: relative;
  z-index: 2;
}

.job-detail-title {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 1;
  pointer-events: none;
  font-size: 21px;
  letter-spacing: 0.01em;
}

.detail-content {
  max-width: 480px;
  min-height: 100vh;
  margin: 0 auto;
  box-sizing: border-box;
  width: 100%;
}

@media (min-width: 768px) {
  .detail-content {
    max-width: 720px;
  }
}

@media (min-width: 1024px) {
  .detail-content {
    max-width: 1100px;
  }
}

@media (min-width: 1440px) {
  .detail-content {
    max-width: 1280px;
  }
}

.review-dialog-content {
  width: 100%;
  max-width: 1100px;
  margin: 0 auto;
  overflow-y: auto;
}

.review-panel {
  min-height: 280px;
}

.modern-font {
  font-family:
    'Inter',
    'Noto Sans Thai',
    -apple-system,
    BlinkMacSystemFont,
    sans-serif;
}

.report-card {
  border-radius: 16px;
  border-color: #ececec;
  box-shadow:
    0 1px 3px rgba(0, 0, 0, 0.05),
    0 4px 10px rgba(0, 0, 0, 0.04);
}

.round-card {
  border-radius: 16px;
  border-color: #ececec;
  box-shadow:
    0 1px 3px rgba(0, 0, 0, 0.05),
    0 4px 10px rgba(0, 0, 0, 0.04);
  animation: detail-card-in 320ms var(--ease-out) both;
}
.round-card:nth-child(1) { animation-delay: 0ms; }
.round-card:nth-child(2) { animation-delay: 50ms; }
.round-card:nth-child(3) { animation-delay: 100ms; }
.round-card:nth-child(n + 4) { animation-delay: 150ms; }

@keyframes detail-card-in {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .round-card {
    animation-duration: 0.01ms !important;
  }
}

.action-btn {
  border-radius: 10px;
  border-width: 1.5px;
  font-weight: 500;
  font-size: 14px;
  padding: 8px 16px;
  height: 44px;
  transition:
    background-color 150ms var(--ease-out),
    box-shadow 150ms var(--ease-out);
}
.action-btn:hover {
  box-shadow: 0 2px 8px rgba(25, 118, 210, 0.15);
}

.house-image-wrapper {
  position: relative;
  width: 100%;
  height: 250px;
  margin-top: 20px;
  border-radius: 12px;
  overflow: hidden;
  transition: box-shadow 150ms var(--ease-out);
}
.house-image-wrapper:focus-visible {
  outline: 2px solid var(--q-primary, #1976d2);
  outline-offset: 2px;
}

.house-img-bg {
  position: absolute;
  inset: 0;
  filter: blur(20px) brightness(0.65) saturate(1.15);
  transform: scale(1.15);
}
.house-img-fg {
  position: absolute;
  inset: 0;
}
.house-img-fg :deep(.q-img__image) {
  background-color: transparent;
}

.house-img-placeholder {
  width: 100%;
  height: 250px;
}

.plan-thumb {
  width: 100px;
  height: 80px;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid #e0e0e0;
  transition: border-color 150ms var(--ease-out);
}
.plan-thumb:focus-visible {
  outline: 2px solid var(--q-primary, #1976d2);
  outline-offset: 2px;
}
@media (hover: hover) and (pointer: fine) {
  .plan-thumb:hover {
    border-color: #90caf9;
  }
}

.plan-img {
  width: 100%;
  height: 100%;
}

.plan-thumb-empty {
  width: 100px;
  height: 80px;
  border-radius: 12px;
  border: 1.5px dashed #e0e0e0;
}

.plan-btn {
  border-radius: 12px;
  padding: 0 18px;
  height: 44px;
  font-weight: 600;
  letter-spacing: 0.1px;
  transition: box-shadow 150ms var(--ease-out);
}
.plan-btn:hover {
  box-shadow: 0 4px 12px rgba(25, 118, 210, 0.25);
}

.create-round-btn {
  border-radius: 50px;
  height: 48px;
  font-size: 15px;
  transition: box-shadow 150ms var(--ease-out);
}
.create-round-btn:hover {
  box-shadow: 0 4px 14px rgba(25, 118, 210, 0.25);
}

.revoke-link-btn {
  font-size: 12px;
  font-weight: 600;
  transition: background-color 150ms var(--ease-out);
}

.share-link-row {
  gap: 10px;
}

.share-message-preview :deep(textarea) {
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
}

.share-copy-btn {
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  padding: 0 14px;
  flex-shrink: 0;
  transition: box-shadow 150ms var(--ease-out);
}
.share-copy-btn:hover {
  box-shadow: 0 3px 10px rgba(25, 118, 210, 0.25);
}

.share-link-input :deep(.q-field__control) {
  border-radius: 10px;
  transition:
    box-shadow 150ms var(--ease-out),
    border-color 150ms var(--ease-out);
}
.share-link-input :deep(.q-field__control):focus-within {
  border-color: rgba(25, 118, 210, 0.5);
  box-shadow: 0 0 0 3px rgba(25, 118, 210, 0.12);
}

.share-link-input :deep(input) {
  font-size: 12px;
  color: #475569;
}

/* Create Round Dialog styling matching the mockup precisely */
.create-round-card {
  border-radius: 24px !important;
  max-width: 420px;
  width: 100%;
  box-shadow:
    0 20px 25px -5px rgba(0, 0, 0, 0.1),
    0 10px 10px -5px rgba(0, 0, 0, 0.04);
}

.text-dark-blue {
  color: #1e293b;
  font-family: 'Outfit', 'Inter', sans-serif;
  font-size: 20px;
  font-weight: 700;
}

.close-dialog-btn {
  font-size: 11px;
}

.field-label {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: #475569;
  letter-spacing: 0.2px;
}

.font-sub {
  font-size: 11px;
  color: #64748b;
}

/* Custom Outlined Inputs with rounded edges and grey background */
.custom-input,
.custom-select {
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background-color: #f8fafc;
  padding: 2px 8px;
  transition: all 0.2s ease-in-out;
}

.custom-input:hover,
.custom-select:hover {
  border-color: #cbd5e1;
}

.custom-input.q-field--focused,
.custom-select.q-field--focused {
  border-color: #3b82f6;
  background-color: #ffffff;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.12);
}

/* Customize Chips */
.custom-select :deep(.q-chip) {
  background: #e2e8f0;
  color: #1e293b;
  font-weight: 500;
  border-radius: 6px;
}

/* Custom Buttons matching screenshot */
.cancel-btn {
  border: 1px solid #e2e8f0 !important;
  color: #475569 !important;
  border-radius: 50px !important;
  font-weight: 600;
  height: 48px;
  font-size: 14px;
}

.cancel-btn:hover {
  background-color: #f8fafc !important;
  border-color: #cbd5e1 !important;
}

.submit-btn {
  background: #2563eb !important; /* Vibrant primary blue from the mockup */
  color: white !important;
  border-radius: 50px !important;
  font-weight: 600;
  height: 48px;
  font-size: 14px;
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.2);
}

.submit-btn:hover {
  background: #1d4ed8 !important;
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.3);
}

/* Style the dropdown menu items */
.custom-dropdown-popup {
  border-radius: 12px !important;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1) !important;
  border: 1px solid #e2e8f0;
}
</style>

<style>
/* Frosted-glass backdrop for this page's dialogs */
.q-dialog__backdrop {
  backdrop-filter: blur(6px) saturate(180%);
  -webkit-backdrop-filter: blur(6px) saturate(180%);
}
</style>
