from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from . import models

admin.site.site_header = "MY LIFE OS"


@admin.register(models.User)
class MyUserAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (("MY LIFE OS", {"fields": ("lang", "height_cm", "birth_year", "start_balance", "month_budget",
                                                                  "savings_goal", "water_goal_ml", "sleep_goal_h", "kcal_goal", "steps_goal")}),)


for m in [models.MonthlyPlan, models.Goal, models.Schedule, models.DailyTask, models.Income, models.Expense, models.Budget,
          models.ShoppingList, models.ShoppingItem, models.Meal, models.FoodItem, models.HealthRecord, models.Workout,
          models.Debt, models.Reminder, models.Report, models.AIConversation, models.UserDocument]:
    admin.site.register(m)
