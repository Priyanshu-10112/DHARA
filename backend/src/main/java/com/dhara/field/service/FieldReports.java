package com.dhara.field.service;

import com.dhara.document.storage.FileStorageService;
import com.dhara.notice.service.NoticePdfService;
import java.util.Map;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import static com.dhara.compensation.service.FinancialContext.*;

@Component
public class FieldReports {
    public static final String DISCLAIMER="DHARA DEMONSTRATION RECORD — NOT AN OFFICIAL GOVERNMENT DOCUMENT";
    private final JdbcClient db;
    private final NoticePdfService pdf;
    private final FileStorageService storage;
    public record File(Resource resource,String filename,String mime) {}

    public FieldReports(JdbcClient db,NoticePdfService pdf,FileStorageService storage) {
        this.db=db; this.pdf=pdf; this.storage=storage;
    }
    public void store(long app,String kind,long id,long version,String title,Map<String,?> fields) {
        String filename=kind.toLowerCase(java.util.Locale.ROOT)+"-"+id+".pdf";
        String key=pdf.store(app,id,Math.toIntExact(version+1),filename,render(app,title,fields,version));
        db.sql("INSERT INTO dhara.field_report_files(entity_kind,entity_id,revision,storage_key,filename) VALUES(?,?,?,?,?)")
                .params(kind,id,version,key,filename).update();
    }
    public File report(long app,String kind,long id,Long revision,String title,Map<String,?> fields) {
        var record=db.sql("""
                SELECT storage_key,filename FROM dhara.field_report_files WHERE entity_kind=:kind AND entity_id=:id
                AND (CAST(:revision AS bigint) IS NULL OR revision=:revision) ORDER BY revision DESC LIMIT 1
                """).param("kind",kind).param("id",id).param("revision",revision).query(ROW).optional();
        if (record.isPresent()) return new File(storage.load(value(record.get(),"storage_key")),value(record.get(),"filename"),"application/pdf");
        if (revision!=null) throw missing("Field report revision");
        return new File(new ByteArrayResource(render(app,title,fields,0)),kind.toLowerCase(java.util.Locale.ROOT)+"-"+id+".pdf","application/pdf");
    }
    private byte[] render(long app,String title,Map<String,?> fields,long version) {
        var caseLabel=db.sql("SELECT concat_ws(' | ',case_number,project_name) FROM dhara.applications WHERE id=?")
                .param(app).query(String.class).single();
        StringBuilder body=new StringBuilder();
        fields.forEach((key,field) -> {
            if (field!=null) body.append(key.replace('_',' ')).append(": ").append(field).append('\n');
        });
        return pdf.render(title,caseLabel,body.toString(),Math.toIntExact(version+1),
                java.util.Objects.toString(fields.get("status"),"Simulation"),DISCLAIMER);
    }
}
