from datetime import timedelta

import pyotp
from django.conf import settings
from django.contrib.auth import authenticate, password_validation
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.db.models import Q
from django.utils import timezone
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import generics, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from apps.core import roles as R
from apps.core.audit import audit

from .models import User
from .serializers import (AdminUserSerializer, ChangePasswordSerializer, LoginSerializer, OTPSerializer,
                          PasswordResetConfirmSerializer, PasswordResetRequestSerializer, RegisterSerializer,
                          UserSerializer)


def issue_tokens(user):
    refresh = RefreshToken.for_user(user)
    refresh["role"] = user.role
    return {"access": str(refresh.access_token), "refresh": str(refresh)}


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    authentication_classes = []
    read_roles = R.PUBLIC
    write_roles = R.PUBLIC
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def create(self, request, *args, **kwargs):
        ser = self.get_serializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = ser.save()
        audit(request, "auth.register", user)
        return Response({"user": UserSerializer(user).data, **issue_tokens(user)}, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    authentication_classes = []
    read_roles = R.PUBLIC
    write_roles = R.PUBLIC
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        ser = LoginSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        ident = ser.validated_data["username"].strip()
        password = ser.validated_data["password"]
        user = User.objects.filter(Q(username__iexact=ident) | Q(email__iexact=ident)).first()
        generic_error = Response({"detail": "Номи корбар ё парол нодуруст аст."}, status=status.HTTP_401_UNAUTHORIZED)
        if user is None:
            audit(request, "auth.login_failed", None, username=ident[:150])
            return generic_error
        if user.is_locked:
            minutes = max(1, int((user.locked_until - timezone.now()).total_seconds() // 60) + 1)
            return Response({"detail": f"Ҳисоб муваққатан баста шудааст. Пас аз {minutes} дақиқа кӯшиш кунед."},
                            status=status.HTTP_423_LOCKED)
        auth_user = authenticate(request, username=user.username, password=password)
        if auth_user is None:
            user.failed_login_attempts += 1
            if user.failed_login_attempts >= settings.LOGIN_MAX_ATTEMPTS:
                user.locked_until = timezone.now() + timedelta(minutes=settings.LOGIN_LOCKOUT_MINUTES)
                user.failed_login_attempts = 0
                audit(request, "auth.locked", user)
            user.save(update_fields=["failed_login_attempts", "locked_until"])
            audit(request, "auth.login_failed", user)
            return generic_error
        if user.totp_enabled:
            otp = (ser.validated_data.get("otp") or "").strip()
            if not otp:
                return Response({"two_factor_required": True, "detail": "Рамзи 2FA-ро ворид кунед."},
                                status=status.HTTP_200_OK)
            if not pyotp.TOTP(user.totp_secret).verify(otp, valid_window=1):
                audit(request, "auth.otp_failed", user)
                return Response({"detail": "Рамзи 2FA нодуруст аст."}, status=status.HTTP_401_UNAUTHORIZED)
        user.failed_login_attempts = 0
        user.locked_until = None
        user.last_login = timezone.now()
        user.save(update_fields=["failed_login_attempts", "locked_until", "last_login"])
        audit(request, "auth.login", user)
        return Response({"user": UserSerializer(user).data, **issue_tokens(user)})


class LogoutView(APIView):
    read_roles = R.AUTHENTICATED
    write_roles = R.AUTHENTICATED

    def post(self, request):
        token = request.data.get("refresh")
        if token:
            try:
                RefreshToken(token).blacklist()
            except TokenError:
                pass
        audit(request, "auth.logout", request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    read_roles = R.AUTHENTICATED
    write_roles = R.AUTHENTICATED

    def get_object(self):
        return self.request.user


class ChangePasswordView(APIView):
    read_roles = R.AUTHENTICATED
    write_roles = R.AUTHENTICATED

    def post(self, request):
        ser = ChangePasswordSerializer(data=request.data, context={"request": request})
        ser.is_valid(raise_exception=True)
        request.user.set_password(ser.validated_data["new_password"])
        request.user.save()
        audit(request, "auth.password_changed", request.user)
        return Response({"detail": "Парол иваз карда шуд.", **issue_tokens(request.user)})


class PasswordResetRequestView(APIView):
    authentication_classes = []
    read_roles = R.PUBLIC
    write_roles = R.PUBLIC
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    def post(self, request):
        ser = PasswordResetRequestSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = User.objects.filter(email__iexact=ser.validated_data["email"], is_active=True).first()
        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            link = f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}"
            send_mail(
                "Барқароркунии парол — TJ LAW UNIVERSITY",
                f"Ассалому алайкум, {user.first_name}!\n\nБарои гузоштани пароли нав ба истиноди зерин гузаред "
                f"(эътибор дорад 1 соат):\n{link}\n\nАгар шумо дархост накарда бошед, ин паёмро нодида гиред.",
                settings.DEFAULT_FROM_EMAIL, [user.email], fail_silently=True,
            )
            audit(request, "auth.password_reset_requested", user)
        # Ҷавоб ҳамеша якхела аст, то мавҷудияти почта ошкор нашавад.
        return Response({"detail": "Агар ин почта дар система бошад, истиноди барқарорсозӣ фиристода шуд."})


class PasswordResetConfirmView(APIView):
    authentication_classes = []
    read_roles = R.PUBLIC
    write_roles = R.PUBLIC
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    def post(self, request):
        ser = PasswordResetConfirmSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            pk = force_str(urlsafe_base64_decode(ser.validated_data["uid"]))
            user = User.objects.get(pk=pk)
        except (User.DoesNotExist, ValueError, TypeError, OverflowError):
            user = None
        if user is None or not default_token_generator.check_token(user, ser.validated_data["token"]):
            return Response({"detail": "Истинод нодуруст ё мӯҳлаташ гузаштааст."}, status=status.HTTP_400_BAD_REQUEST)
        password_validation.validate_password(ser.validated_data["new_password"], user)
        user.set_password(ser.validated_data["new_password"])
        user.failed_login_attempts = 0
        user.locked_until = None
        user.save()
        audit(request, "auth.password_reset_done", user)
        return Response({"detail": "Пароли нав гузошта шуд. Акнун ворид шавед."})


class TwoFactorSetupView(APIView):
    read_roles = R.AUTHENTICATED
    write_roles = R.AUTHENTICATED

    def post(self, request):
        user = request.user
        user.totp_secret = pyotp.random_base32()
        user.totp_enabled = False
        user.save(update_fields=["totp_secret", "totp_enabled"])
        uri = pyotp.TOTP(user.totp_secret).provisioning_uri(name=user.email, issuer_name="TJ LAW UNIVERSITY")
        return Response({"secret": user.totp_secret, "otpauth_uri": uri})


class TwoFactorEnableView(APIView):
    read_roles = R.AUTHENTICATED
    write_roles = R.AUTHENTICATED

    def post(self, request):
        ser = OTPSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = request.user
        if not user.totp_secret or not pyotp.TOTP(user.totp_secret).verify(ser.validated_data["otp"], valid_window=1):
            return Response({"detail": "Рамз нодуруст аст."}, status=status.HTTP_400_BAD_REQUEST)
        user.totp_enabled = True
        user.save(update_fields=["totp_enabled"])
        audit(request, "auth.2fa_enabled", user)
        return Response({"detail": "Аутентификатсияи дуомила фаъол шуд."})


class TwoFactorDisableView(APIView):
    read_roles = R.AUTHENTICATED
    write_roles = R.AUTHENTICATED

    def post(self, request):
        ser = OTPSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = request.user
        if not user.totp_enabled or not pyotp.TOTP(user.totp_secret).verify(ser.validated_data["otp"], valid_window=1):
            return Response({"detail": "Рамз нодуруст аст."}, status=status.HTTP_400_BAD_REQUEST)
        user.totp_enabled = False
        user.totp_secret = ""
        user.save(update_fields=["totp_enabled", "totp_secret"])
        audit(request, "auth.2fa_disabled", user)
        return Response({"detail": "2FA хомӯш карда шуд."})


class UserAdminViewSet(viewsets.ModelViewSet):
    """Идоракунии корбарон (танҳо маъмурон; декан ва муовинон — хондан)."""

    serializer_class = AdminUserSerializer
    read_roles = R.MANAGEMENT
    write_roles = R.ADMINS
    filterset_fields = ["role", "is_active"]
    search_fields = ["username", "email", "first_name", "last_name"]
    ordering_fields = ["last_name", "date_joined", "last_login"]

    def get_queryset(self):
        return User.objects.all().order_by("last_name", "first_name")

    def perform_update(self, serializer):
        old_role = serializer.instance.role
        user = serializer.save()
        if old_role != user.role:
            audit(self.request, "user.role_changed", user, old=old_role, new=user.role)

    def perform_destroy(self, instance):
        if instance == self.request.user:
            from rest_framework.exceptions import ValidationError

            raise ValidationError("Худро нест карда наметавонед.")
        # Корбар нест намешавад, балки ғайрифаъол мегардад (барои ҳифзи таърихи натиҷаҳо).
        instance.is_active = False
        instance.save(update_fields=["is_active"])
        audit(self.request, "user.deactivated", instance)

    @action(detail=True, methods=["post"])
    def unlock(self, request, pk=None):
        user = self.get_object()
        user.locked_until = None
        user.failed_login_attempts = 0
        user.save(update_fields=["locked_until", "failed_login_attempts"])
        audit(request, "user.unlocked", user)
        return Response({"detail": "Ҳисоб кушода шуд."})
