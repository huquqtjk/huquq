from django.contrib import admin

from apps.core.admin_mixins import LibraryAdmin, RoleAdmin

from .models import AudioBook, Book, Video


@admin.register(Book)
class BookAdmin(LibraryAdmin):
    list_display = ["title", "authors", "category", "year", "language", "license", "is_published", "text_extracted"]
    list_filter = ["category", "language", "license", "is_published"]
    search_fields = ["title", "authors", "isbn"]
    filter_horizontal = ["subjects", "author_teachers"]


@admin.register(AudioBook)
class AudioBookAdmin(RoleAdmin):
    list_display = ["title", "kind", "status", "speaker", "subject"]
    list_filter = ["kind", "status", "language"]
    search_fields = ["title", "speaker"]


@admin.register(Video)
class VideoAdmin(RoleAdmin):
    list_display = ["title", "subject", "is_published"]
    list_filter = ["is_published"]
