const api = require('../../utils/api');

Page({
  data: {
    memberId: '',
    memberName: '',
    familyHistoryDiabetes: true,
    heavySalt: true,
    moderateExerciseDays: 2,
    latestAssessment: null,
  },

  onShow() {
    const app = getApp();
    api.fetchHealthState().then(({ state }) => {
      const m =
        state.members.find((x) => x.id === app.globalData.activeMemberId) || state.members[0];
      const latest = (m.questionnaireHistory && m.questionnaireHistory[0]) || null;
      this.setData({
        memberId: m.id,
        memberName: m.name,
        latestAssessment: latest ? latest.assessment : null,
      });
    });
  },

  onToggleDiabetesFam(e) {
    this.setData({ familyHistoryDiabetes: e.detail.value });
  },

  onToggleSalt(e) {
    this.setData({ heavySalt: e.detail.value });
  },

  onChangeDays(e) {
    this.setData({ moderateExerciseDays: e.detail.value });
  },

  onSubmitSurvey() {
    const answers = {
      chronicDiseases: ['none'],
      familyHistoryDiabetes: this.data.familyHistoryDiabetes,
      familyHistoryHypertension: false,
      familyHistoryCvd: false,
      medicationAdherence: 'none_needed',
      saltOilPreference: this.data.heavySalt ? 'heavy' : 'light',
      dailyVegFruit: 'insufficient',
      wholeGrainRatio: 'medium',
      sugaryFriedFreq: 'weekly_1_3',
      smokingStatus: 'never',
      alcoholFreq: 'occasional',
      moderateExerciseDays: this.data.moderateExerciseDays,
      exerciseMinutesPerSession: 30,
      vigorousExerciseDays: 0,
      sedentaryHoursPerDay: 8,
      sleepHours: '6_to_7',
      sleepLatencyOver30: 1,
      nightWakeOrSnore: 1,
      daytimeFatigue: 1,
      phq9: [0, 0, 1, 1, 0, 0, 0, 0, 0],
      gad7: [1, 0, 1, 0, 0, 0, 0],
      remarks: '通过微信小程序提交',
    };

    api.submitQuestionnaire(this.data.memberId, answers).then(({ submission, source }) => {
      this.setData({ latestAssessment: submission.assessment });
      wx.showToast({
        title: source === 'live' ? '已同步后端并评估' : '模拟评估已生成',
        icon: 'success',
      });
    });
  },
});
