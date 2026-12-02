package at.bmd.models.dto;

// minimal view of a user (id + name + email), used by the frontend to resolve "the current user"
// and as the response of the name+email sign-in check (see UserAPI.login)
public record UserSummaryDto(
        Long id,
        String name,
        String email
) {
}
