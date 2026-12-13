"""Нақшҳои корбарон ва гурӯҳбандии онҳо барои ҳуқуқи дастрасӣ."""

SUPER_ADMIN = "super_admin"
FACULTY_ADMIN = "faculty_admin"
DEAN = "dean"
VICE_DEAN = "vice_dean"
HEAD_OF_DEPARTMENT = "head_of_department"
TEACHER = "teacher"
LIBRARIAN = "librarian"
STUDENT = "student"
GUEST = "guest"

ROLE_CHOICES = [
    (SUPER_ADMIN, "Super Admin"),
    (FACULTY_ADMIN, "Администратори факултет"),
    (DEAN, "Декан"),
    (VICE_DEAN, "Муовини декан"),
    (HEAD_OF_DEPARTMENT, "Мудири кафедра"),
    (TEACHER, "Омӯзгор"),
    (LIBRARIAN, "Китобдор"),
    (STUDENT, "Донишҷӯ"),
    (GUEST, "Меҳмон"),
]

# Махсус: хондан барои ҳама (ҳатто бе воридшавӣ) ё барои ҳар корбари воридшуда.
PUBLIC = "public"
AUTHENTICATED = "authenticated"

ADMINS = frozenset({SUPER_ADMIN, FACULTY_ADMIN})
MANAGEMENT = ADMINS | {DEAN, VICE_DEAN}
ACADEMIC_STAFF = MANAGEMENT | {HEAD_OF_DEPARTMENT, TEACHER}
LIBRARY_STAFF = ADMINS | {LIBRARIAN}
CONTENT_STAFF = ACADEMIC_STAFF | {LIBRARIAN}
MEMBERS = ACADEMIC_STAFF | {LIBRARIAN, STUDENT}
ALL_ROLES = frozenset(r for r, _ in ROLE_CHOICES)

# Нақшҳое, ки маълумоти шахсии донишҷӯёнро дида метавонанд.
PERSONAL_DATA_READERS = MANAGEMENT | {HEAD_OF_DEPARTMENT}


def role_of(user):
    if not user or not user.is_authenticated:
        return None
    if user.is_superuser:
        return SUPER_ADMIN
    return getattr(user, "role", GUEST)


def has_role(user, roles):
    role = role_of(user)
    if role is None:
        return False
    if role == SUPER_ADMIN:
        return True
    return role in roles
