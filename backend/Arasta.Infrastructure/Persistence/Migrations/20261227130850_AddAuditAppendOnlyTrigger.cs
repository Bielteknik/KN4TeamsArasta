using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Arasta.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddAuditAppendOnlyTrigger : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            if (ActiveProvider == "Npgsql.EntityFrameworkCore.PostgreSQL")
            {
                migrationBuilder.Sql("""
                    CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
                    RETURNS trigger AS $$
                    BEGIN
                        RAISE EXCEPTION 'audit_logs is append-only: UPDATE and DELETE operations are forbidden';
                    END;
                    $$ LANGUAGE plpgsql;

                    DROP TRIGGER IF EXISTS trg_audit_logs_append_only ON audit_logs;

                    CREATE TRIGGER trg_audit_logs_append_only
                    BEFORE UPDATE OR DELETE ON audit_logs
                    FOR EACH ROW
                    EXECUTE FUNCTION prevent_audit_log_mutation();

                    REVOKE UPDATE, DELETE ON TABLE audit_logs FROM PUBLIC;
                    """);
            }
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            if (ActiveProvider == "Npgsql.EntityFrameworkCore.PostgreSQL")
            {
                migrationBuilder.Sql("""
                    DROP TRIGGER IF EXISTS trg_audit_logs_append_only ON audit_logs;
                    DROP FUNCTION IF EXISTS prevent_audit_log_mutation();
                    """);
            }
        }
    }
}
