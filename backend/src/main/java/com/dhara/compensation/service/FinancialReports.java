package com.dhara.compensation.service;

import com.dhara.document.storage.FileStorageService;
import com.dhara.notice.service.NoticePdfService;
import java.util.Map;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import static com.dhara.compensation.service.FinancialContext.*;

@Service
public class FinancialReports {
    static final String DISCLAIMER="DHARA DEMONSTRATION DOCUMENT — NOT AN OFFICIAL GOVERNMENT OR FINANCIAL RECORD";
    private final JdbcClient db;
    private final NoticePdfService pdf;
    private final FileStorageService storage;

    public FinancialReports(JdbcClient db,NoticePdfService pdf,FileStorageService storage) {
        this.db=db;
        this.pdf=pdf;
        this.storage=storage;
    }

    public record File(String filename,Resource resource) {}

    public void save(long app,long id,String kind,long revision,String filename,String title,String state,String body) {
        String snapshot=context(app)+"\n"+body;
        byte[] bytes=pdf.render(title,"",snapshot,Math.toIntExact(revision+1),state,DISCLAIMER);
        var key=pdf.store(app,id,Math.toIntExact(revision+1),filename,bytes);
        db.sql("""
                INSERT INTO dhara.financial_reports(application_id,entity_id,kind,revision,filename,storage_key,snapshot)
                VALUES (?,?,?,?,?,?,?)
                """).params(app,id,kind,revision,filename,key,snapshot).update();
    }

    public File stored(String kind,long id,Long revision) {
        var row=db.sql("""
                SELECT filename,storage_key FROM dhara.financial_reports WHERE kind=:kind AND entity_id=:id
                    AND (CAST(:revision AS bigint) IS NULL OR revision=:revision)
                ORDER BY revision DESC LIMIT 1
                """).param("kind",kind).param("id",id).param("revision",revision).query(ROW).optional()
                .orElseThrow(() -> missing("Demonstration PDF"));
        return new File(value(row,"filename"),storage.load(value(row,"storage_key")));
    }

    public File render(long app,String filename,String title,String state,Iterable<? extends Map<String,?>> rows) {
        var content=new StringBuilder();
        rows.forEach(row -> {
            row.forEach((key,value) -> {
                if (value!=null) content.append(key.replace('_',' ')).append(": ").append(value).append('\n');
            });
            content.append('\n');
        });
        return new File(filename,new ByteArrayResource(pdf.render(title,context(app),content.toString(),1,state,DISCLAIMER)));
    }

    private String context(long app) {
        return db.sql("SELECT concat_ws(' | ',case_number,project_name) FROM dhara.applications WHERE id=?")
                .param(app).query(String.class).single()+"\nDemonstration issue date: "+today()+"\nCurrency: INR";
    }
}
