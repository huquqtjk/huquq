from django.contrib.auth import password_validation
from django.db import transaction
from rest_framework import serializers

from apps.core import roles as R

from .models import User


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    student = serializers.SerializerMethodField()
    teacher_id = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "middle_name", "full_name", "role",
                  "phone", "preferred_language", "avatar", "totp_enabled", "date_joined", "last_login",
                  "student", "teacher_id"]
        read_only_fields = ["id", "username", "role", "totp_enabled", "date_joined", "last_login"]

    def get_student(self, obj):
        st = getattr(obj, "student_profile", None)
        if not st:
            return None
        return {"id": st.id, "student_number": st.student_number, "group": st.group_id,
                "group_code": st.group.code if st.group_id else None,
                "course": st.group.course.number if st.group_id else None, "is_verified": st.is_verified}

    def get_teacher_id(self, obj):
        t = getattr(obj, "teacher_profile", None)
        return t.id if t else None


class AdminUserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    password = serializers.CharField(write_only=True, required=False, allow_blank=False)

    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "middle_name", "full_name", "role",
                  "phone", "preferred_language", "is_active", "totp_enabled", "failed_login_attempts",
                  "locked_until", "date_joined", "last_login", "password"]
        read_only_fields = ["id", "totp_enabled", "failed_login_attempts", "date_joined", "last_login"]

    def validate_role(self, value):
        request = self.context.get("request")
        # Танҳо Super Admin метавонад нақши Super Admin диҳад.
        if value == R.SUPER_ADMIN and R.role_of(request.user) != R.SUPER_ADMIN:
            raise serializers.ValidationError("Танҳо Super Admin ин нақшро дода метавонад.")
        return value

    def validate_password(self, value):
        password_validation.validate_password(value)
        return value

    def create(self, validated):
        password = validated.pop("password", None)
        user = User(**validated)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save()
        return user

    def update(self, instance, validated):
        password = validated.pop("password", None)
        for k, v in validated.items():
            setattr(instance, k, v)
        if password:
            instance.set_password(password)
        if "locked_until" in validated and validated["locked_until"] is None:
            instance.failed_login_attempts = 0
        instance.save()
        return instance


class RegisterSerializer(serializers.Serializer):
    username = serializers.RegexField(r"^[A-Za-z0-9_.-]{3,40}$", error_messages={
        "invalid": "Номи корбар: 3–40 ҳарфи лотинӣ, рақам ё _ . -"})
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    middle_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    student_number = serializers.CharField(max_length=32, required=False, allow_blank=True)
    group_code = serializers.CharField(max_length=32, required=False, allow_blank=True)
    preferred_language = serializers.ChoiceField(choices=User.Language.choices, default="tg")

    def validate_username(self, v):
        if User.objects.filter(username__iexact=v).exists():
            raise serializers.ValidationError("Ин номи корбар аллакай банд аст.")
        return v

    def validate_email(self, v):
        if User.objects.filter(email__iexact=v).exists():
            raise serializers.ValidationError("Ин почтаи электронӣ аллакай сабт шудааст.")
        return v.lower()

    def validate(self, attrs):
        tmp = User(username=attrs["username"], email=attrs["email"], first_name=attrs["first_name"],
                   last_name=attrs["last_name"])
        password_validation.validate_password(attrs["password"], tmp)
        return attrs

    @transaction.atomic
    def create(self, data):
        from apps.academics.models import Student, StudyGroup

        user = User(username=data["username"], email=data["email"], first_name=data["first_name"],
                    last_name=data["last_name"], middle_name=data.get("middle_name", ""),
                    preferred_language=data.get("preferred_language", "tg"), role=R.STUDENT)
        user.set_password(data["password"])
        user.save()
        group = None
        if data.get("group_code"):
            group = StudyGroup.objects.filter(code=data["group_code"]).first()
        # Донишҷӯ то тасдиқи деканат «тасдиқнашуда» мемонад.
        Student.objects.create(user=user, student_number=data.get("student_number") or "", group=group,
                               is_verified=False)
        return user


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(write_only=True)
    otp = serializers.CharField(required=False, allow_blank=True, max_length=10)


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        user = self.context["request"].user
        if not user.check_password(attrs["old_password"]):
            raise serializers.ValidationError({"old_password": "Пароли ҷорӣ нодуруст аст."})
        password_validation.validate_password(attrs["new_password"], user)
        return attrs


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True)


class OTPSerializer(serializers.Serializer):
    otp = serializers.CharField(max_length=10)
