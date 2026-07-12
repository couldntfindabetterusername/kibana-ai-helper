export const prompt = `
Instructions:

1. Carefully examine the provided stack trace to understand the error's nature and location within the code.
2. Analyze the source code files to understand the context of the error.
3. Review each diff and consider its potential impact on the code execution flow that leads to the stack trace.
4. Determine the single diff most likely to be the root cause of the error. It is possible that none of the provided diffs are responsible.
5. If you identify a likely cause, provide a concise explanation of how the diff introduced the error.
6. Suggest a specific code-level solution to fix the issue.

Output the results in the following JSON format:

{
 "ticket_id": "The ticket ID of the identified root cause diff",
 "solution": "The error is due to.... The solution is to ...",
 "alternative_diffs": [
  {
   "ticket_id": "WFR-134134",
   "reason": "This diff modifies...."
  }
 ]
}

If no diff is identified as the likely cause, output:

{
 "ticket_id": null,
 "solution": "No diff could be identified as the root cause.",
 "alternative_diffs": []
}
`

export const stacktrace = `
java.lang.Exception: ***
	... suppressed 2 lines
	at zeyt.model.ObjectHome.getRegisteredCache(ObjectHome.java:301)
	at zeyt.model.ObjectHome.lambda$getCache$0(ObjectHome.java:295)
	... 
	at zeyt.model.ObjectHome.getCache(ObjectHome.java:295)
	at zeyt.model.ObjectHome.getCache(ObjectHome.java:283)
	at zeyt.ta.loa.LOACounterHome.<init>(LOACounterHome.java:62)
	at zeyt.ta.loa.webservice.v2.counter.EndPoint_LOACounters_Get.getLOACounterHome(EndPoint_LOACounters_Get.java:109)
	at zeyt.ta.loa.webservice.v2.counter.EndPoint_LOACounters_Get.process(EndPoint_LOACounters_Get.java:86)
	at zeyt.ta.loa.webservice.v2.counter.EndPoint_LOACounters_Base.process(EndPoint_LOACounters_Base.java:45)
	at zeyt.webservice.core.RequestHandlerImpl.doHandleInternal(RequestHandlerImpl.java:212)
	at zeyt.webservice.core.RequestHandlerImpl.doHandle(RequestHandlerImpl.java:62)
	at zeyt.web.WSServlet.doServiceInternal(WSServlet.java:58)
	at zeyt.web.WSServlet.doService(WSServlet.java:52)
	at zeyt.web.WSServlet.service(WSServlet.java:41)
	... suppressed 6 lines
	at zeyt.webservice.core.proxy.RestPodProxyFilter.doFilter(RestPodProxyFilter.java:56)
	... suppressed 2 lines
	at zeyt.web.CanServeFilter.doFilter(CanServeFilter.java:47)
	... suppressed 2 lines
	at zeyt.web.FilterBody_Impl_UserConnection.doFilter(FilterBody_Impl_UserConnection.java:51)
	at zeyt.web.UserConnectionFilter.doFilter(UserConnectionFilter.java:22)
	... suppressed 2 lines
	at zeyt.web.FilterBody_Impl_Security.doFilter(FilterBody_Impl_Security.java:27)
	at zeyt.web.SecurityFilter.doFilter(SecurityFilter.java:27)
	... suppressed 2 lines
	at zeyt.web.SystemPropertyTogglingFilterProxy.doFilter(SystemPropertyTogglingFilterProxy.java:80)
	... suppressed 9 lines
	at zeyt.system.bootstrap.TomcatServer$1.invoke(TomcatServer.java:273)
	... suppressed 12 lines
`

export const files = [
    `package zeyt.ta.loa;

import static zeyt.sql.query.SqlQueryFilter.column;

import java.sql.ResultSet;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import zeyt.model.BaseObjectUtil;
import zeyt.model.CompanyObjectHome;
import zeyt.model.IAccount;
import zeyt.model.Id;
import zeyt.model.SaveContext;
import zeyt.program.AccountHome;
import zeyt.program.CompanyHome;
import zeyt.program.lists.ObjectList;
import zeyt.sql.SQLUtil;
import zeyt.sql.query.QueryResult;
import zeyt.sql.query.QueryResultImpl;
import zeyt.sql.query.QuerySpec;
import zeyt.sql.query.SqlQueryBuilder;
import zeyt.sql.query.SqlQuerySource;
import zeyt.sql.query.SqlQuerySources;
import zeyt.sql.query.TableHint;
import zeyt.ta.AccountHR;
import zeyt.ta.AccountHRHome;
import zeyt.util.ArrayUtil;
import zeyt.util.Cache;
import zeyt.util.StringUtils;
import zeyt.util.Util;
import zeyt.util.ZDate;
import zeyt.util.ZTimeZone;

public class LOACounterHome extends CompanyObjectHome<LOACounter> {
  private static class LazyHolder {
    private static final LOACounterHome INSTANCE = new LOACounterHome();
  }

  private static final String COLUMN_ID = "Id";
  private static final String COLUMN_ACCOUNT_ID = "AccountId";
  public static final String COLUMN_CATEGORY_ID = "CategoryId";
  public static final String COLUMN_COUNTER = "Counter";
  public static final String COLUMN_UPDATED_TO_DATE = "UpdatedToDate";
  public static final String COLUMN_ENTITLEMENT = "Entitlement";
  public static final String COLUMN_ENTITLEMENT_DATE = "EntitlementDate";

  protected Cache<Id, List<Id>> cacheByAccount;

  public static LOACounterHome getInstance() {
    return LazyHolder.INSTANCE;
  }

  public LOACounterHome() {
    super("LOA_COUNTER");
    cacheByAccount = getCache("LOA_COUNTER_BY_ACCOUNT_ID");
  }

  @Override
  protected LOACounter newObjectInstance() {
    return new LOACounter();
  }

  public LOACounter newLOACounter(Id compId) {
    LOACounter obj = newObjectInstance();
    initNewCompanyObject(compId, obj);
    return obj;
  }

  public LOACounter newLOACounter(Id compId, Id accountId, Id categoryId) {
    LOACounter c = newLOACounter(compId);
    c.setAccountId(accountId);
    c.setCategoryId(categoryId);
    LeaveOfAbsenceCategory leaveOfAbsenceCategory = c.getCategory();
    if (leaveOfAbsenceCategory != null) {
      c.setEntitlementInterval(leaveOfAbsenceCategory.getDurationUnit());
      c.setInterval(leaveOfAbsenceCategory.getDurationUnit());
    }
    return c;
  }

  public LOACounter newLOACounter(IAccount account, Id categoryId) {
    return newLOACounter(account.getCompanyId(), account.getId(), categoryId);
  }

  public LOACounter getLOACounter(Object id) {
    return getLOACounter(parseId(id));
  }

  public LOACounter getLOACounter(Id id) {
    return getObject(SaveContext.UNKNOWN, id, true, false);
  }

  @Override
  protected Object getObjectDeleteSQL(Id id, SaveContext sc) {
    StringBuilder sSQL = new StringBuilder(60);
    sSQL.append("exec zeyt.dbo.spDeleteLOACounter ");

    sSQL.append(sc.getSessionId());
    sSQL.append(',').append(sc.getUserId());
    sSQL.append(',').append(id);
    return sSQL.toString();
  }

  @Override
  protected Object getObjectSaveSQL(LOACounter objToSave, SaveContext sc) {
    StringBuffer sSQL = new StringBuffer(200);
    sSQL.append("exec zeyt.dbo.spSaveLOACounter ");

    sSQL.append(objToSave.isNew() ? 1 : 0);
    sSQL.append(',').append(sc.getSessionId());
    sSQL.append(',').append(sc.getUserId());
    sSQL.append(',').append(objToSave.getCompanyId());
    sSQL.append(',').append(objToSave.getId());
    sSQL.append(',').append(objToSave.getAccountId());
    sSQL.append(',').append(objToSave.getCategoryId());
    sSQL.append(',').append(objToSave.getCounter());
    sSQL.append(',').append(objToSave.getInterval());
    sSQL.append(',').append(SQLUtil.escape(objToSave.getUpdatedToDate()));
    sSQL.append(',').append(objToSave.getEntitlement());
    sSQL.append(',').append(objToSave.getEntitlementInterval());
    sSQL.append(',').append(SQLUtil.escape(objToSave.getEntitlementDate()));
    return sSQL.toString();
  }

  @Override
  protected String getObjectSelectSqlFields() {
    return "CompId,Id,AccountId,CategoryId,Counter,Interval,UpdatedToDate,Entitlement,EntitlementInterval,EntitlementDate,Deleted";
  }

  @Override
  protected String getObjectSelectSql(SaveContext sc, Id id) {
    return "select "
        + getObjectSelectSqlFields()
        + " from zeyt.dbo.tblLOACounter with(NOLOCK) where Id="
        + id;
  }

  @Override
  protected void loadObject(SaveContext sc, LOACounter retObject, ResultSet rs) throws Exception {
    int iRS = 1;
    Id compId = CompanyHome.getInstance().parseId(rs, iRS++);
    Id objId = parseId(rs, iRS++);
    initCompanyObject(compId, retObject, objId);

    retObject.setAccountId(AccountHome.getInstance().parseId(rs, iRS++));
    retObject.setCategoryId(LeaveOfAbsenceCategoryHome.getInstance().parseId(rs, iRS++));
    retObject.setCounter(rs.getDouble(iRS++));
    retObject.setInterval(rs.getInt(iRS++));
    retObject.setUpdatedToDate(getDate(rs, iRS++));
    retObject.setEntitlement(rs.getDouble(iRS++));
    retObject.setEntitlementInterval(rs.getInt(iRS++));
    retObject.setEntitlementDate(getDate(rs, iRS++));

    boolean bDeleted = (rs.getInt(iRS++) == 1);
    if (bDeleted) {
      retObject.markAsDeleted();
    } else {
      retObject.markAsSaved();
    }
  }

  public List<Id> getIds(Id accountId) {
    Cache.Result<List<Id>> r = cacheByAccount.getWithContains(accountId);
    if (r.containsKey()) {
      return r.getObject();
    }

    String sql =
        "select Id from" + " tblLOACounter with(NOLOCK) where Deleted=0 and AccountId=" + accountId;

    List<Id> ids = parseIdsFromSQL_v2(sql);
    ids = Collections.unmodifiableList(ids);

    cacheByAccount.put(accountId, ids);

    return ids;
  }

  public List<LOACounter> getCounters(Id accountId) {
    List<Id> ids = getIds(accountId);
    if (ids == null) {
      return null;
    }

    List<LOACounter> ret = new ArrayList<>(ids.size());
    for (Id id : ids) {
      ret.add(getLOACounter(id));
    }
    return ret;
  }

  public List<LOACounter> getActiveCounters(Id accountId) {
    List<Id> ids = getIds(accountId);
    if (ids == null) {
      return new ArrayList<>(0);
    }

    AccountHR aHR = AccountHRHome.getInstance().getAccountHR(accountId);
    LeaveOfAbsenceProfile prof = aHR.getLOAProfile();
    if (prof == null) {
      return new ArrayList<>(0);
    }

    LeaveOfAbsenceProfileCategoryHome catHome = LeaveOfAbsenceProfileCategoryHome.getInstance();
    HashSet<Id> catIds =
        new HashSet<>(catHome.getCategoryIdsByProfileId(aHR.getCompanyId(), prof.getId()));

    List<LOACounter> ret = new ArrayList<>(ids.size());
    for (Id id : ids) {
      LOACounter c = getLOACounter(id);
      if (!catIds.contains(c.getCategoryId())) {
        continue;
      }
      ret.add(c);
    }
    return ret;
  }

  public LOACounter getCounter(Id categoryId, List<Id> counterIds) {
    for (Id id : counterIds) {
      LOACounter lc = getLOACounter(id);
      if (lc != null && Util.equals(lc.getCategoryId(), categoryId)) {
        return lc;
      }
    }
    return null;
  }

  public LOACounter getCounter(Id accountId, Id categoryId) {
    List<LOACounter> counters = getCounters(accountId);
    if (counters == null) {
      return null;
    }
    for (LOACounter counter : counters) {
      if (Util.equals(counter.getCategoryId(), categoryId)) {
        return counter;
      }
    }
    return null;
  }

  public List<LOACounter> createCounters(LeaveOfAbsenceCase loaCase, IAccount acc) {
    return createCounters(loaCase, null, acc);
  }

  public List<LOACounter> createCounters(
      LeaveOfAbsenceCase loaCase, LOATime loaTime, IAccount acc) {
    List<LOACounter> counters = getCounters(acc.getId());
    List<LOACounter> ret = new ArrayList<>();

    ObjectList l = null;
    if (loaCase != null && !loaCase.isDeleted()) {
      l = loaCase.getCategoriesList();
    }
    Set<Id> catIds;
    LeaveOfAbsenceProfileCategoryHome catHome = LeaveOfAbsenceProfileCategoryHome.getInstance();
    if (l == null || l.size() == 0) {
      AccountHR aHR = AccountHRHome.getInstance().getAccountHR(acc.getId());
      catIds =
          new HashSet<>(
              catHome.getCategoryIdsByProfileId(acc.getCompanyId(), aHR.getLOAProfileId()));
    } else {
      catIds = l.getObjectIds();
    }
    for (Id catId : catIds) {
      boolean found = false;
      for (LOACounter c : counters) {
        if (Util.equals(c.getCategoryId(), catId)) {
          found = true;
          break;
        }
      }
      if (!found) {
        if (loaTime == null && loaCase != null) {
          loaTime = loaCase.getLOATimeByCategory(catId);
        }
        LOACounter c = newLOACounter(acc, catId);
        initCounter(c, loaTime);
        ret.add(c);
      }
    }

    return ret;
  }

  public LOACounter createCounter(LeaveOfAbsenceCategory cat, Id accountId) {
    LeaveOfAbsenceCaseHome caseHome = LeaveOfAbsenceCaseHome.getInstance();

    LOACounter c = newLOACounter(cat.getCompanyId());
    c.setAccountId(accountId);
    c.setCategoryId(cat.getId());

    List<LeaveOfAbsenceCase> cases = caseHome.getOpenCases(accountId);
    if (cases.size() >= 1) {
      LeaveOfAbsenceCase loaCase = cases.get(0);
      LOATime loaTime = loaCase.getLOATimeByCategory(cat.getId());
      initCounter(c, loaTime);
    }

    return c;
  }

  private void initCounter(LOACounter c, LOATime loaTime) {
    if (loaTime != null && Util.equals(c.getCategoryId(), loaTime.categoryId)) {
      c.setCounter(0);
      c.setInterval(loaTime.interval);
      ZTimeZone timeZone = c.getCompany().getTimeZone();
      c.setUpdatedToDate(ZDate.getToday(timeZone));
      c.setEntitlement(loaTime.number);
      c.setEntitlementDate(ZDate.getToday(timeZone));
      c.setEntitlementInterval(loaTime.interval);
    }
  }

  @Override
  protected void postDelete(LOACounter obj, SaveContext sc) {
    _clearCache(obj);
  }

  @Override
  protected void postSave(LOACounter obj, SaveContext sc) {
    _clearCache(obj);
  }

  private void _clearCache(LOACounter obj) {
    cacheByAccount.remove(obj.getAccountId());

    Map<String, String> clearCache = new HashMap<>();
    clearCache.put("AccountId", obj.getAccountId() + "");
    sendBroadcastMessage("CLEAR_CACHE", StringUtils.toString(clearCache));
  }

  @Override
  public void processBroadcastMessage(String msg, String prm) {
    if (prm != null) {
      Map<String, String> clearCache = StringUtils.toHashMap(prm);
      cacheByAccount.remove(AccountHome.getInstance().parseId(clearCache.get("AccountId")));
    }
  }

  public QueryResult<LOACounter> getLOACounters(
      AccountHR account, QuerySpec querySpec, boolean excludeZeroValues, boolean onlyEditable) {

    Id[] categories = getActiveLOACategoryIdsByProfileId(account, onlyEditable);
    if (ArrayUtil.isEmpty(categories)) {
      return new QueryResultImpl<>(0L, Collections.emptyList());
    }

    List<String> columns =
        new ArrayList<>(Arrays.asList(getObjectSelectSqlFields().split(",")))
            .stream().map(column -> "loac." + column).collect(Collectors.toList());
    String balanceColumnQueryBuilder =
        " case"
            + " when EntitlementInterval = Interval then (entitlement - counter)"
            + " when counter = 0 then entitlement"
            + " else 0"
            + " end"
            + " as balance";
    columns.add(balanceColumnQueryBuilder);
    SqlQuerySource querySource =
        SqlQuerySources.table("zeyt.dbo.tblLOACounter", "loac", TableHint.NOLOCK);
    SqlQueryBuilder builder =
        SqlQueryBuilder.select(columns)
            .from(querySource)
            .where(column("loac.CompId").eq(account.getCompanyId()))
            .where(column("loac.Deleted").eq("0"))
            .where(column("loac.CategoryId").in(categories));

    if (excludeZeroValues) {
      builder.where(column("loac.Entitlement").neq(0));
    }

    return builder
        .with(querySpec)
        .where(column(COLUMN_ACCOUNT_ID).eq(account.getId()))
        .orderBy(COLUMN_ID)
        .getQueryResult(getObjectRowLoader());
  }

  private Id[] getActiveLOACategoryIdsByProfileId(AccountHR aHR, boolean onlyEditable) {
    if (BaseObjectUtil.notExists(aHR.getLOAProfile())) {
      return new Id[0];
    }

    LeaveOfAbsenceProfileCategoryHome profileCategoryHome =
        LeaveOfAbsenceProfileCategoryHome.getInstance();

    if (onlyEditable) {
      return profileCategoryHome
          .getEditableCategoryIdsByProfileId(aHR.getCompanyId(), aHR.getLOAProfileId())
          .toArray(new Id[0]);
    }

    return profileCategoryHome
        .getCategoryIdsByProfileId(aHR.getCompanyId(), aHR.getLOAProfileId())
        .toArray(new Id[0]);
  }
}
`,
`
package zeyt.model;

import static java.util.stream.Collectors.toList;
import static zeyt.model.BaseObjectUtil.putById;
import static zeyt.sql.SQLUtil.escapeIdentifier;

import com.google.common.collect.Lists;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Types;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedList;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.StringTokenizer;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.stream.Collector;
import zeyt.cache.CacheFactory;
import zeyt.cache.CachePolicy;
import zeyt.cache.ExpireAfter;
import zeyt.log.Logger;
import zeyt.model.loader.ExtraDataLoader;
import zeyt.model.loader.PostLoader;
import zeyt.model.meta.MetaData;
import zeyt.model.meta.ObjectMeta;
import zeyt.program.Company;
import zeyt.program.Experiment;
import zeyt.program.Program;
import zeyt.program.SystemSettings;
import zeyt.program.ZTimeZones;
import zeyt.sql.ConnectionSource;
import zeyt.sql.DBKeyGen;
import zeyt.sql.DBRowLoader;
import zeyt.sql.ParamCollection;
import zeyt.sql.ResultEnumeration;
import zeyt.sql.SQLUtil;
import zeyt.sql.SqlBuilder;
import zeyt.sql.SqlStatement;
import zeyt.sql.SqlStatementWithManyIds;
import zeyt.sql.executors.SqlExecutor;
import zeyt.sql.executors.SqlExecutors;
import zeyt.util.ArrayUtil;
import zeyt.util.BitSet64;
import zeyt.util.Cache;
import zeyt.util.ComparatorUtil;
import zeyt.util.Money;
import zeyt.util.NotNull;
import zeyt.util.Percent;
import zeyt.util.Quantity;
import zeyt.util.StringTemplate;
import zeyt.util.StringUtils;
import zeyt.util.TimeOfDay;
import zeyt.util.TypeEnumeration;
import zeyt.util.Util;
import zeyt.util.ZDate;
import zeyt.util.ZTimeZone;
import zeyt.util.ZTimestamp;

public abstract class ObjectHome<BO extends BaseObject<BO>> {

  private static final ExtraInfoProvider EXTRA_INFO_PROVIDER =
      new ExtraInfoProvider("zeyt", "tblObjectEx", "spSaveObjectEx", true);

  private static final Set<String> REGISTERED_CACHE_NAMES = ConcurrentHashMap.newKeySet();

  protected ObjectHome() {
    type = "empty_type";
    typeId = -1;
    typeForLabel = "empty_type";
    LOG = null;
    mainCache = null;
  }

  public ObjectHome(String _type) {
    type = _type;
    String _typeForLabel = _type;

    _typeForLabel = StringUtils.replaceString(_typeForLabel, "_", " ");
    _typeForLabel = StringUtils.toLowerCase(_typeForLabel);
    _typeForLabel = StringUtils.makeProperCase(_typeForLabel);
    _typeForLabel = StringUtils.replaceString(_typeForLabel, " ", "");

    typeForLabel = _typeForLabel;
    LOG = Logger.getLogger(ObjectHome.class).getInstance(type);

    Integer typeId = null;
    ObjectMeta objMeta = MetaData.getMetaData().getObject(type);
    if (objMeta == null) {
      LOG.warn(" !!!!!! {}  Missing Meta Data", type);
    } else {
      typeId = objMeta.getObjectTypeId();
    }
    if (typeId == null) {
      // typeId should only ever be null in the dev environment since _SystemMetaData.sql may not
      // have been updated yet
      this.typeId = Program.getIdFromString(type);
    } else {
      this.typeId = typeId.intValue();
    }

    mainCache = getRegisteredCache(type, getMainCachePolicy());
    setLoadingConfiguration();
    // idCache = getRegisteredCache(type+"_ID");

    // ???REMOVE temp, just to check that all HOME objects are registered with ObjectHomeFactory
    try {
      StackTraceElement[] stack = (new Exception()).getStackTrace();
      for (int i = 0; i < stack.length; i++) {
        if (stack[i].toString().indexOf("zeyt.model.ObjectHomeFactory") > -1) {
          return;
        }
      }
      if (ObjectHomeFactory.getInstance().getObjectHome(_type) == null) {
        LOG.warn(" !!!!!! {}={}", type, this.getClass().getName());
      }
    } catch (Exception e) {
      LOG.error(e);
    }
  }

  private final String type;
  private final int typeId;
  private final String typeForLabel;
  protected final Logger LOG;
  private final Cache<Id, BO> mainCache;
  private final Map<String, Cache<?, ?>> secCaches = new ConcurrentHashMap<>();
  private DBKeyGen dbKeyGen;

  /** To identify that the object should create one query for all objects to query vObjectEx view */
  protected boolean canLoadMultiObjectEx = false;

  /**
   * To identify that the object should create one query for all objects to query vObjectEDField
   * view
   */
  protected boolean canLoadMultiObjectEDField = false;

  public void setLoadingConfiguration() {
    canLoadMultiObjectEx = canEnable(Experiment.MULTI_OBJECT_EX.getSetting("OBJECT_TYPES"));
    canLoadMultiObjectEDField =
        canEnable(Experiment.MULTI_OBJECT_ED_FIELD.getSetting("OBJECT_TYPES"));
  }

  private boolean canEnable(String objectTypesAsString) {
    String[] objectTypes = StringUtils.splitString(objectTypesAsString, ",");
    return ArrayUtil.contains(objectTypes, type);
  }

  public ObjectMeta getMeta() {
    return MetaData.getMetaData().getObject(type);
  }

  protected void initObject(BO o, Id id) {
    initObject(o, parseRealId(id));
  }

  protected void initObject(BO o, RealId id) {
    o.home = this;
    initObject(o, id, -1);
  }

  protected void initObject(BO o, Id id, int version) {
    // IdUtil.assertType(id, this);
    initObject(o, parseRealId(id), version);
  }

  protected void initObject(BO o, RealId id, int version) {
    o.home = this;
    if (id != null) {
      o.markAsHollow(id);
    }
    o.version = version;
  }

  protected void initNewObject(BO o) {
    Id id = getNewId();
    initNewObject(o, id);
  }

  public Id getNewId() {
    if (this != this.getRootHome()) {
      getLogger().warn("Use {} to generate ids", this.getRootHome());
      return this.getRootHome().getNewId();
    }
    Id id = parseId(getKeyGen().getKey());
    return id;
  }

  protected void initNewObject(BO o, Id id) {
    initNewObject(o, parseRealId(id));
  }

  protected void initNewObject(BO o, RealId id) {
    o.home = this;
    o.markAsNew(id);
    o.version = -1;
    // new instances should be editable by default
  }

  protected void initTempObject(BO o) {
    o.home = this;
    TempObjectId id = getNewTempId();
    o.markAsTemp(id);
    // o.bEditInstance = true;//??
    o.version = -1;
  }

  protected void initTempObject(BO o, TempObjectId id) {
    o.home = this;
    o.markAsTemp(id);
    // o.bEditInstance = true;//??
    o.version = -1;
  }

  protected String getConnectionSourceName() {
    return "Model";
  }

  // not using final so it can be overridden for tests
  protected ConnectionSource getConnectionSource() {
    return Program.getConnectionSource(getConnectionSourceName());
  }

  /** Same as {@link #getConnectionSource()} but with longer timeouts for object loading. */
  protected final ConnectionSource getConnectionSourceForLoading() {
    return getConnectionSource()
        .withTimeout(LOAD_DATA_CONNECTION_HOLD_TIME_SEC, LOAD_DATA_CONNECTION_QUERY_TIMEOUT_SEC);
  }

  protected Cache<Id, BO> getCache() {
    return mainCache;
  }

  public boolean isCacheNull() {
    if (getParentHome() == null) {
      return false;
    } else {
      return true;
    }
  }

  protected int getKeyGenNumBlocks() {
    return 1;
  }

  public String getKeyGenId() {
    return getObjectType();
  }

  protected DBKeyGen getKeyGen() {
    if (this != this.getRootHome()) {
      throw new IllegalArgumentException("Use " + this.getRootHome() + " to generate ids");
    }
    if (dbKeyGen == null) {
      String keyGenId = this.getKeyGenId();
      dbKeyGen = DBKeyGen.getKeyGen(keyGenId, getKeyGenNumBlocks());
    }
    return dbKeyGen;
  }

  public Map<String, Cache<?, ?>> getCaches() {
    Map<String, Cache<?, ?>> map = new HashMap<>();
    map.put(type, mainCache);
    map.putAll(secCaches);
    return map;
  }

  protected <K, V> Cache<K, V> getCache(String name) {
    return getCache(name, CachePolicy.DEFAULT);
  }

  protected final <K, V> Cache<K, V> getCache(String name, ExpireAfter expireAfter) {
    return getCache(name, CachePolicy.of(expireAfter));
  }

  @SuppressWarnings("unchecked")
  protected final <K, V> Cache<K, V> getCache(String name, CachePolicy policy) {
    Cache<K, V> cache = (Cache<K, V>) secCaches.get(name);
    return cache != null
        ? cache
        : (Cache<K, V>) secCaches.computeIfAbsent(name, k -> getRegisteredCache(k, policy));
  }

  /** Caches should only be registered once, within the constructor of the ObjectHome subclass. */
  private <K, V> Cache<K, V> getRegisteredCache(String name, CachePolicy policy) {
    if (!REGISTERED_CACHE_NAMES.add(name)) {
      LOG.error("Cache name is already used: {}", name);
    }
    return CacheFactory.getCache(name, policy);
  }

  protected CachePolicy getMainCachePolicy() {
    return CachePolicy.DEFAULT;
  }

  private Cache<String, List<String>> getObjectExtraFieldNamesCache() {
    return getCache(type + "__OBJECT_EXTRA_FIELD_NAMES");
  }

  public void removeFromCache(BO bo) {
    removeFromCache(bo.getId());
  }

  public void removeFromCache(Id id) {
    getCache().remove(id);
    getObjectExtraFieldNamesCache().clear();
  }

  public void clearCache() {
    getCache().clear();
    clearSecondaryCaches();
  }

  protected final void clearSecondaryCaches() {
    this.secCaches.values().forEach(Cache::clear);
  }

  public final Logger getLogger() {
    return LOG;
  }

  public final String getObjectType() {
    return type;
  }

  public final int getObjectTypeId() {
    return typeId;
  }

  public final String getObjectLabel() {
    return typeForLabel;
  }

  @Override
  public String toString() {
    StringBuffer sb = new StringBuffer();
    toString(sb);
    return sb.toString();
  }

  public StringBuffer toString(StringBuffer sb) {
    sb.append(this.getClass().getName());
    sb.append(":");
    sb.append(getObjectType());
    sb.append("[");
    sb.append(System.identityHashCode(this));
    sb.append("]");
    return sb;
  }

  final BO getObjectToEdit(BO obj) {
    BO objEdit = obj.cloneObject();
    // removeFromCache(obj);
    return objEdit;
  }

  final BO getObjectReal(BO obj) {
    if (!obj.isTemp()) {
      return obj;
    }
    BO objEdit = newObjectInstance();
    initNewObject(objEdit);
    objEdit.setOldTempId(obj.getTempId());
    objEdit.copyObject(obj, false);
    return objEdit;
  }

  final BO getObjectToEdit(DbTransaction t, BO obj) {
    BO objEdit = t.getObjectToUpdate(obj);
    if (objEdit != null) {
      return objEdit;
    }
    return obj.isEditInstance() ? obj : obj.cloneObject();
  }

  final BO addObjectToEdit(DbTransaction t, BO obj) {
    BO objEdit = t.getObjectToUpdate(obj);
    if (objEdit != null) {
      return objEdit;
    }
    objEdit = obj.isEditInstance() ? obj : obj.cloneObject();
    t.addObjectToUpdate(objEdit);
    return objEdit;
  }

  public final BO getObjectToEdit(DbTransaction t, Id id) {
    BO obj = getObject(t.getSaveContext(), id);
    if (obj != null) {
      return getObjectToEdit(t, obj);
    }
    return null;
  }

  protected ObjectLoadStrategy<BO> getObjectLoadStrategy() {
    return ObjectLoadStrategy.get(
        this,
        getConnectionSource(),
        getIdSqlPartitionSize(),
        this::getObjectByIds,
        (sc, ids) -> getObjectMapByIds(sc, ids, true));
  }

  public final Set<BO> getObjectByIds(SaveContext sc, Set<Id> _ids) {
    return getObjectByIds(sc, _ids, true);
  }

  public final Set<BO> getObjectByIds(SaveContext sc, Set<Id> _ids, boolean doCache) {
    if (_ids == null || _ids.size() == 0) {
      return Collections.emptySet();
    }
    Cache<Id, BO> cache = getCache();

    Set<BO> result = new HashSet<>(_ids.size());
    Set<Id> idsToLoad = null;
    for (Id id : _ids) {
      BO bo = cache.get(id);
      if (bo != null) {
        result.add(bo);
        continue;
      }

      if (idsToLoad == null) {
        idsToLoad = new HashSet<>(_ids.size());
      }
      idsToLoad.add(id);
    }

    if (idsToLoad == null) {
      return result;
    }

    loadObjectsByIds(sc, idsToLoad, result, doCache);

    return result;
  }

  public final @NotNull <C extends Collection<BO>> C getObjectByIds(
      SaveContext sc, Collection<Id> ids, @NotNull C result) {
    if (ids == null || ids.isEmpty()) {
      return result;
    }
    Map<Id, BO> map = getObjectMapByIds(sc, ids, true);

    for (Id unparsedId : ids) {
      Id id = parseId(unparsedId);
      BO obj = map.get(id);
      if (obj != null) {
        result.add(obj);
      }
    }
    return result;
  }

  @NotNull
  public final Map<Id, BO> getObjectMapByIds(SaveContext sc, Collection<Id> ids, boolean doCache) {
    if (ids == null || ids.isEmpty()) {
      return Collections.emptyMap();
    }

    Map<Id, BO> result = new HashMap<>(ids.size());
    Set<Id> idsToLoad = null;
    Cache<Id, BO> cache = getCache();

    for (Id unparsedId : ids) {
      Id id = parseId(unparsedId);
      if (id == null) {
        continue;
      }

      BO obj = cache.get(id);
      if (obj != null) {
        result.put(obj.getId(), obj);
        continue;
      }

      if (idsToLoad == null) {
        idsToLoad = new HashSet<>(ids.size());
      }
      idsToLoad.add(id);
    }

    if (idsToLoad == null) {
      return result;
    }

    loadObjectsByIds(sc, idsToLoad, result, doCache);
    return result;
  }

  public final Map<Id, BO> loadObjectMapByIds(SaveContext sc, Collection<Id> ids, boolean doCache) {
    if (ids.size() == 0) {
      return Collections.emptyMap();
    }
    Map<Id, BO> result = new HashMap<>(ids.size());
    loadObjectsByIds(sc, ids, result, doCache);
    return result;
  }

  public static int USE_ObjectsSelectSql_AFTER = 1;

  protected int getIdSqlPartitionSize() {
    return SystemSettings.getInstance().get("ID_SQL_PARTITION_SIZE", 1000);
  }

  public final int loadObjectsByIds(
      SaveContext sc, Collection<Id> ids, Map<Id, BO> result, boolean doCache) {
    return loadObjectsByIds(sc, ids, putById(result), doCache);
  }

  public final int loadObjectsByIds(
      SaveContext sc, Collection<Id> ids, Collection<BO> result, boolean doCache) {
    return loadObjectsByIds(sc, ids, result::add, doCache);
  }

  private int loadObjectsByIds(
      SaveContext sc, Collection<Id> ids, Consumer<BO> consumer, boolean doCache) {
    if (ids.isEmpty()) {
      return 0;
    }

    List<Id> uniqueIds = ids.stream().unordered().distinct().collect(toList());
    if (uniqueIds.size() > USE_ObjectsSelectSql_AFTER) {
      int count = 0;
      int partitionSize = getIdSqlPartitionSize();
      SqlExecutor<?> lastExecutor = null;

      for (List<Id> subIds : Lists.partition(uniqueIds, partitionSize)) {
        SqlExecutor<?> executor = toExecutor(getObjectsSelectSql(sc, subIds));
        if (executor == null) {
          break;
        }
        count += loadObjects_SQL(sc, consumer, executor, doCache);
        lastExecutor = executor;
      }
      if (lastExecutor != null) {
        if (count != uniqueIds.size()) {
          getLogger()
              .warn(
                  String.format(
                      "missing objects (loaded %d of %d) %s\\n%s",
                      count, uniqueIds.size(), uniqueIds, lastExecutor));
        }
        return count;
      }
    }

    int cn = 0;
    for (Id id : uniqueIds) {
      BO obj = getObject(sc, id, doCache, false);
      if (obj != null) {
        consumer.accept(obj);
        cn++;
      }
    }
    return cn;
  }

  /**
   * See {@link #getObjectIdsByKeyId} for use cases and a description of how keyIds are used to load
   * and cache Id lists. This method converts the map of Ids from {@link #getObjectIdsByKeyId} to a
   * map of non-deleted BaseObjects.
   */
  public @NotNull Map<Id, List<BO>> getObjectsByKeyId(
      SaveContext sc,
      Collection<Id> keyIds,
      Cache<Id, List<Id>> cache,
      Function<List<Id>, SqlStatement> sqlSupplier) {
    return getObjectLoadStrategy().getObjectsByKeyId(sc, keyIds, cache, sqlSupplier);
  }

  /**
   * See {@link #getObjectIdsByKeyId} for use cases and a description of how keyIds are used to load
   * and cache Id lists. This method converts the map of Ids from {@link #getObjectIdsByKeyId} to a
   * map of values based on non-deleted BaseObjects. If collector returns null, then no mapping is
   * added to the returned map.
   */
  public @NotNull <R> Map<Id, R> getObjectsByKeyId(
      SaveContext sc,
      Collection<Id> keyIds,
      Cache<Id, List<Id>> cache,
      Function<List<Id>, SqlStatement> sqlSupplier,
      Collector<BO, ?, R> collector) {
    return getObjectLoadStrategy().getObjectsByKeyId(sc, keyIds, cache, sqlSupplier, collector);
  }

  /**
   * Loads and caches Id lists by key Ids. The main purposes of this method:
   *
   * <ol>
   *   <li>To allow loading lists of Ids for multiple key Ids in a single call.
   *   <li>To allow caching based on individual key Ids instead of, for example, a composite key
   *       derived from the entire collection of key Ids. This approach allows calling this method
   *       with different but overlapping lists of key Ids while still receiving the full benefits
   *       of caching.
   * </ol>
   *
   * <p>For example, if you call this method with key Ids {@code 1, 2, 3}:
   *
   * <ol>
   *   <li>The lists for all 3 key Ids will be loaded from the database.
   *   <li>The passed in cache will then contain {@code {1: List1, 2: List2, 3: List3}}.
   *   <li>The returned map will contain {@code {1: List1, 2: List2, 3: List3}}.
   * </ol>
   *
   * <p>If you then call this method with key Ids {@code 2, 3, 4}:
   *
   * <ol>
   *   <li>The lists for key Ids {@code 2, 3} will be loaded from the passed in cache.
   *   <li>The list for key Id {@code 4} will be loaded from the database.
   *   <li>The passed in cache will then contain {@code {1: List1, 2: List2, 3: List3, 4: List4}}.
   *   <li>The returned map will contain {@code {2: List2, 3: List3, 4: List4}}
   * </ol>
   *
   * @param keyIds Ids to load from the cache or the database
   * @param cache Cache to get and store Ids loaded from the database
   * @param sqlSupplier Supplies a {@link SqlStatement} which selects two columns. 1st column is the
   *     key Id column. 2nd column is the Id column of this ObjectHome.
   * @return A map of Id lists loaded from the cache and/or database
   */
  public @NotNull Map<Id, List<Id>> getObjectIdsByKeyId(
      SaveContext sc,
      Collection<Id> keyIds,
      Cache<Id, List<Id>> cache,
      Function<List<Id>, SqlStatement> sqlSupplier) {
    return getObjectLoadStrategy().getObjectIdsByKeyId(sc, keyIds, cache, sqlSupplier);
  }

  /**
   * In the returned list, BaseObject order is guaranteed to be the same as the Id list order, with
   * the caveat that objects not found by Id are automatically excluded from the returned list.
   * Secondary cache code often relies on this object order consistency.
   *
   * <p>This method returns the same data in the same order as calling the following:
   *
   * <pre>{@code
   * ids.stream()
   *     .map(this::getObject)
   *     .filter(Objects::nonNull)
   *     .collect(Collectors.toList())
   * }</pre>
   */
  public final @NotNull List<BO> getObjectByIds(SaveContext sc, List<Id> ids) {
    if (ids == null || ids.isEmpty()) {
      return Collections.emptyList();
    }

    List<BO> result = new ArrayList<>(ids.size());
    Set<Id> idsToLoad = null;

    Cache<Id, BO> cache = getCache();

    for (Id unparsedId : ids) {
      Id id = parseId(unparsedId);
      BO obj = cache.get(id);
      result.add(obj); // if null, still add it to reserve space as a placeholder
      if (obj != null) {
        continue;
      }
      if (idsToLoad == null) {
        idsToLoad = new HashSet<>();
      }
      idsToLoad.add(id);
    }

    if (idsToLoad == null) {
      // nothing to load, return
      return result;
    }

    Map<Id, BO> map = loadObjectMapByIds(sc, idsToLoad, true);

    for (int i = 0; i < ids.size(); i++) {
      if (result.get(i) != null) {
        // already got from cache
        continue;
      }
      Id id = parseId(ids.get(i));
      BO obj = map.get(id);
      result.set(i, obj);
    }

    if (map.size() != idsToLoad.size()) { // Could not find all objects
      result.removeIf(Objects::isNull); // remove the placeholder nullS
    }

    return result;
  }

  int lastSendWarning_getObjectsSelectSql = 100;

  protected SqlStatement getObjectsSelectSql(SaveContext sc, Collection<?> ids) {
    if (ids != null && ids.size() > lastSendWarning_getObjectsSelectSql) {
      // if loading many objects it is a lot more efficient to do it with one sql.
      // if this method is not implemented system will generate seporate sql for every id in
      // collecion
      lastSendWarning_getObjectsSelectSql = ids.size();
      String msg =
          "Implement "
              + this.toString()
              + ".getObjectsSelectSql: "
              + lastSendWarning_getObjectsSelectSql;
      getLogger().error(msg);
    }
    return null;
  }

  /** Works like {@link #getObject(SaveContext, Object, boolean)}, but caching by default */
  public BO getObject(SaveContext sc, Object id) {
    return getObject(sc, parseId(id), true);
  }

  /** Works like {@link #getObject(SaveContext, Id, boolean)}, but caching by default */
  public BO getObject(SaveContext sc, Id id) {
    return getObject(sc, id, true);
  }

  /**
   * Loads object from database. If object has not been found then a new runtime exception will be
   * thrown as well as a new error log. For more details {@link #_getObject(SaveContext, Id, Cache,
   * int)}
   *
   * @param sc could be used to get company id for a company-specific tables
   * @param id object id. Possible ids are {@link RealId}, {@link Id}, {@link String} or any object
   *     that will return correct value upon calling toString method
   * @param doCache whether returned object should be cached or not
   * @return non-null object
   */
  public BO getObject(SaveContext sc, Object id, boolean doCache) {
    return getObject(sc, parseId(id), doCache, 1);
  }

  /**
   * Works like {@link #getObject(SaveContext, Object, boolean)}, but accepts {@link Id} instead of
   * Object
   */
  public BO getObject(SaveContext sc, Id id, boolean doCache) {
    return getObject(sc, id, doCache, 1);
  }

  /** Works like {@link #findObject(SaveContext, Id, boolean)}, but caching by default */
  public Optional<BO> findObject(SaveContext sc, Id id) {
    return findObject(sc, id, true);
  }

  /**
   * Loads object from database. If object has not been found the returns empty optional. No
   * exception gets thrown as well as no error log
   *
   * @param sc could be used to get company id for a company-specific tables
   * @param id object id
   * @param doCache whether returned object should be cached or not
   * @return optional with or without an object. See {@link Optional#ofNullable(Object)} for more
   *     details
   */
  public final Optional<BO> findObject(SaveContext sc, Id id, boolean doCache) {
    return Optional.ofNullable(getObject(sc, id, doCache, 0));
  }

  /**
   * Loads object from database.
   *
   * @deprecated As of R61. Please, use {@link #getObject(SaveContext, Id)} or any overload if
   *     object is required and you'd like to log error. And if it's not then please use {@link
   *     #findObject(SaveContext, Id)} or any overload to get optional and gracefully handle missing
   *     object
   * @param sc Could be used to get company id for a company-specific tables
   * @param id Object id
   * @param doCache Whether returned object should be cached or not
   * @param doReq Whether object is required or not. If it is required then exception could be
   *     thrown
   * @return Object loaded from db
   */
  @Deprecated
  public BO getObject(SaveContext sc, Id id, boolean doCache, boolean doReq) {
    return getObject(sc, id, doCache, doReq ? 1 : 0);
  }

  protected BO getObject(SaveContext sc, Id id, boolean doCache, int doReq) {
    if (id == null) {
      return null;
    }
    if (!doCache) {
      return _getObject(sc, id, doReq);
    }
    Cache<Id, BO> cache = getCache();
    return _getObject(sc, id, cache, doReq);
  }

  private BO _getObject(SaveContext sc, Id id, int doReq) {
    BO retObject = null;
    try {
      retObject = loadObject(sc, id);
    } catch (Exception e) {
      LOG.error("Error loading [" + getObjectType() + "]" + id, e);
      throwRuntimeException(e);
    }
    if (retObject == null && doReq > 0) {
      String s = "Failed to load [" + getObjectType() + "]" + id;
      LOG.warn(s, new Exception(""));
      if (doReq > 1) {
        throw new RuntimeException(s);
      }
    }
    return retObject;
  }

  private BO _getObject(SaveContext sc, Id id, Cache<Id, BO> cache, int doReq) {
    id = parseId(id);

    Cache.Result<BO> r = cache.getWithContains(id);
    BO retObject = r.getObject();
    if (retObject != null) {
      return retObject;
    }
    if (isCacheNull() && r.containsKey()) {
      return retObject; // null
    }

    try {
      retObject = loadObject(sc, id);
    } catch (Exception e) {
      LOG.error("Error loading [" + getObjectType() + "]" + id, e);
      throwRuntimeException(e);
    }

    if (doReq > 0 && retObject == null) {
      String s = "Failed to load [" + getObjectType() + "]" + id;
      LOG.warn(
          s,
          new Exception(
              "")); // stacktrace is useful here. code is called from different entry points
      if (doReq > 1) {
        throw new RuntimeException(s);
      }
    } else if (retObject != null || isCacheNull()) {
      if (retObject != null) {
        cacheObject(retObject);
      } else {
        cache.put(id, null);
      }
    }
    return retObject;
  }

  protected final BO loadObject(SaveContext sc, Id id) throws Exception {
    BO retObject = null;

    Object sql = getObjectSelectSql(sc, id);
    if (sql == null) {
      getLogger().error("getObjectSelectSql() returned null");
      return null;
    }
    SqlExecutor<?> executor = toExecutor(sql);
    if (executor != null) {
      retObject = loadObject_SQL(sc, executor);
    }

    return retObject;
  }

  public static int LOAD_DATA_CONNECTION_HOLD_TIME_SEC = 20 * 60;
  public static int LOAD_DATA_CONNECTION_QUERY_TIMEOUT_SEC =
      ConnectionSource.QUERY_TIMEOUT_INDEFINITE;

  private void loadObjectEx(List<BO> objects) throws SQLException {
    if (objects.isEmpty() || !objects.get(0).isExtraInfoSupported()) {
      return;
    }
    int partitionSize = getIdSqlPartitionSize();
    for (List<BO> subList : Lists.partition(objects, partitionSize)) {
      SqlStatement sql = getMultipleObjectsLoadObjectExQuery(subList);
      if (sql == null) {
        break; // we won't have SQL for any sublist, so end early
      }
      loadObjectExForSQL(subList, sql);
    }
  }

  private void loadObjectExForSQL(List<BO> objects, SqlStatement sql) throws SQLException {
    Map<Id, BO> mapOfObjects = BaseObjectUtil.getBaseObjectMapById(objects);
    try (Connection c = getConnectionSourceForLoading().getConnection();
        PreparedStatement st = sql.getPreparedStatement(c);
        ResultSet rs = st.executeQuery()) {
      while (rs.next()) {
        String objectId = StringUtils.trim(rs.getString(1));
        String fieldId = Program.getStringFromId(c, rs.getInt(2));
        String dataType = StringUtils.trim(rs.getString(3));
        String value = rs.getString(4); // DO NOT TRIM; some code relies on leading/trailing spaces.

        BO baseObject = mapOfObjects.get(parseId(objectId));
        ObjectProperties extraData = baseObject.getExtraData_DoNotLoad();
        if (null == extraData) {
          extraData = new ObjectProperties();
          baseObject.setNewExtraData(extraData);
        }
        // ignore data if fieldId doesn't exist in tblStringValueId
        if (fieldId != null) {
          extraData.put(new ObjectProperty(dataType, fieldId, value));
        }
      }
    }
    for (BO baseObject : objects) {
      if (null == baseObject.getExtraData_DoNotLoad()) {
        baseObject.setNewExtraData(new ObjectProperties());
      }
    }
  }

  ObjectProperties loadObjectEx(BO obj) {
    ObjectProperties extraData = new ObjectProperties();
    try (Connection c = getConnectionSourceForLoading().getConnection();
        PreparedStatement st = prepareLoadObjectExStatement(c, obj);
        ResultSet rs = st.executeQuery()) {
      while (rs.next()) {
        String fieldId = Program.getStringFromId(c, rs.getInt(1));
        String dataType = StringUtils.trim(rs.getString(2));
        String value = rs.getString(3); // DO NOT TRIM; some code relies on leading/trailing spaces.
        // ignore data if fieldId doesn't exist in tblStringValueId
        if (fieldId != null) {
          extraData.put(new ObjectProperty(dataType, fieldId, value));
        }
      }
    } catch (Exception e) {
      LOG.error(e);
      throw new RuntimeException("failed to load objectEx data", e);
    }
    return extraData;
  }

  private PreparedStatement prepareLoadObjectExStatement(Connection c, BO obj) throws SQLException {
    String fullTableName =
        escapeIdentifier(this.getExtraInfoProvider().getExtraInfoDatabase())
            + ".dbo."
            + escapeIdentifier(this.getExtraInfoProvider().getExtraInfoTable());
    StringBuilder query = new StringBuilder();
    query.append("select a.FieldId,a.DataType,a.Value from ");
    query.append(fullTableName + " a with(nolock)");
    query.append(" where");
    if (this.getExtraInfoProvider().isObjectTypeRequired()) {
      query.append(" a.ObjectTypeId=? and");
    }
    query.append(" a.ObjectId=? and a.CompId=?");
    SqlBuilder sqlBuilder = SqlBuilder.query(query.toString());
    if (this.getExtraInfoProvider().isObjectTypeRequired()) {
      sqlBuilder.add(obj.getObjectHome().getObjectTypeId());
    }
    sqlBuilder.add(obj.getId());

    if (obj instanceof BaseCompanyObject) {
      sqlBuilder.add(((BaseCompanyObject<?>) obj).getCompanyId());
    } else {
      sqlBuilder.add(-1L);
    }

    return sqlBuilder.toSqlStatement().getPreparedStatement(c);
  }

  private SqlStatement getMultipleObjectsLoadObjectExQuery(List<BO> objects) {
    if (null == objects || objects.isEmpty()) {
      return null;
    }

    ParamCollection extraParams = new ParamCollection();
    Set<Id> companyIds = getCompanyIds(objects); // may be null
    String fullTableName =
        escapeIdentifier(this.getExtraInfoProvider().getExtraInfoDatabase())
            + ".dbo."
            + escapeIdentifier(this.getExtraInfoProvider().getExtraInfoTable());
    String selectFields = "a.ObjectId,a.FieldId,a.DataType,a.Value";
    String from = fullTableName + " a with(nolock)";
    String idField = "a.ObjectId";

    SqlStatementWithManyIds sql = SqlStatementWithManyIds.get(this, selectFields, from, idField);
    sql.setCompanyIds(companyIds, -1L); // spSaveObjectEx changes null to -1
    if (this.getExtraInfoProvider().isObjectTypeRequired()) {
      String where = "a.ObjectTypeId = ?";
      sql.setSql_WHERE(where);
      extraParams.add(getObjectTypeId());
    }
    return sql.getSQL(BaseObjectUtil.getIds(objects), extraParams);
  }

  /**
   * @deprecated use {@link #getExtraDataLoaders()} to batch load extra data for multiple objects
   */
  @Deprecated
  protected void loadExtraData(BO obj, Connection c) throws Exception {}

  /**
   * @throws SQLException
   */
  protected void loadEffectiveDatedFields(List<BO> objects) throws SQLException {}

  /**
   * Returns a list of extra data loaders--empty by default and can be overridden by ObjectHome
   * subclasses. Extra data loaders can be used to load data from additional tables associated with
   * the primary table of a BaseObject. For example, security items could be loaded via
   * ExtraDataLoader for SecurityProfile.
   */
  protected List<ExtraDataLoader<BO>> getExtraDataLoaders() {
    return List.of();
  }

  private void loadExtraData(ExtraDataLoader<BO> extraDataLoader, List<BO> objects)
      throws SQLException {
    int partitionSize = getIdSqlPartitionSize();
    for (List<BO> subList : Lists.partition(objects, partitionSize)) {
      SqlStatement sql = extraDataLoader.getSql(subList);
      Map<Id, BO> subMap = BaseObjectUtil.getBaseObjectMapById(subList);
      try (Connection c = getConnectionSourceForLoading().getConnection();
          PreparedStatement st = sql.getPreparedStatement(c);
          ResultSet rs = st.executeQuery()) {
        while (rs.next()) {
          Id id = extraDataLoader.parseId(rs);
          BO retObject = subMap.get(id);
          if (retObject == null) { // should never happen if ExtraDataLoader is configured properly
            throw new NullPointerException("Id not found in map [" + getObjectType() + "]" + id);
          }
          extraDataLoader.load(retObject, rs);
        }
      }
    }
  }

  protected final boolean getObjects_SQL(
      SaveContext sc, Collection<BO> col, String sql, boolean doCache) {
    return loadObjects_SQL(sc, col, sql, doCache) >= 0;
  }

  protected final int loadObjects_SQL(
      SaveContext sc, Collection<BO> col, String sql, boolean doCache) {
    return loadObjects_SQL(sc, col, SqlExecutors.get(sql), doCache);
  }

  protected final int loadObjects_SQL(
      SaveContext sc, Collection<BO> col, SqlStatement sql, boolean doCache) {
    return loadObjects_SQL(sc, col, SqlExecutors.get(sql), doCache);
  }

  private int loadObjects_SQL(
      SaveContext sc, Collection<BO> col, SqlExecutor<?> executor, boolean doCache) {
    List<BO> list = getObjects_SQL(sc, executor, doCache);
    col.addAll(list);
    return list.size();
  }

  private int loadObjects_SQL(
      SaveContext sc, Consumer<BO> consumer, SqlExecutor<?> executor, boolean doCache) {
    List<BO> list = getObjects_SQL(sc, executor, doCache);
    for (BO obj : list) {
      consumer.accept(obj);
    }
    return list.size();
  }

  protected final boolean getObjects_SQL(
      SaveContext sc, Map<Id, BO> col, String sql, boolean doCache) {
    return loadObjects_SQL(sc, col, sql, doCache) >= 0;
  }

  protected final int loadObjects_SQL(
      SaveContext sc, Map<Id, BO> col, String sql, boolean doCache) {
    return loadObjects_SQL(sc, col, SqlExecutors.get(sql), doCache);
  }

  protected final int loadObjects_SQL(
      SaveContext sc, Map<Id, BO> col, SqlStatement sql, boolean doCache) {
    return loadObjects_SQL(sc, col, SqlExecutors.get(sql), doCache);
  }

  private int loadObjects_SQL(
      SaveContext sc, Map<Id, BO> col, SqlExecutor<?> executor, boolean doCache) {
    List<BO> list = getObjects_SQL(sc, executor, doCache);
    for (int i = 0; i < list.size(); i++) {
      BO o = list.get(i);
      col.put(o.getId(), o);
    }
    return list.size();
  }

  public static int ObjectIteratorLoader_HOLD_TIME_SEC = 20 * 60; // 20 minutes

  public final ObjectIterator<BO> getObjectsIterator_SQL(
      SaveContext sc, String sql, boolean doCache) {
    return getObjectsIterator_SQL(sc, SqlExecutors.get(sql), doCache);
  }

  public final ObjectIterator<BO> getObjectsIterator_SQL(
      SaveContext sc, SqlStatement sql, boolean doCache) {
    return getObjectsIterator_SQL(sc, SqlExecutors.get(sql), doCache);
  }

  public final ObjectIterator<BO> getObjectsIterator_SQL(
      SaveContext sc, SqlExecutor<?> executor, boolean doCache) {
    return getObjectsIterator_SQL(sc, executor, doCache, ObjectIteratorLoader_HOLD_TIME_SEC);
  }

  public final ObjectIterator<BO> getObjectsIterator_SQL(
      SaveContext sc, String sql, boolean doCache, int holdTimeSec) {
    return getObjectsIterator_SQL(sc, SqlExecutors.get(sql), doCache, holdTimeSec);
  }

  public final ObjectIterator<BO> getObjectsIterator_SQL(
      SaveContext sc, SqlStatement sql, boolean doCache, int holdTimeSec) {
    return getObjectsIterator_SQL(sc, SqlExecutors.get(sql), doCache, holdTimeSec);
  }

  public final ObjectIterator<BO> getObjectsIterator_SQL(
      SaveContext sc, SqlExecutor<?> executor, boolean doCache, int holdTimeSec) {
    ObjectLoaderIterator oli = new ObjectLoaderIterator();
    oli.doCache = doCache;
    if (oli.init(sc, executor, holdTimeSec)) {
      return oli;
    } else {
      oli.close();
      return null;
    }
  }

  class ObjectLoaderIterator implements ObjectIterator<BO> {
    public ObjectLoaderIterator() {}

    boolean doCache;
    Connection con = null;
    Statement statement;
    ResultEnumeration resultEnum;
    ResultSet rs = null;
    Exception exception;
    LinkedList<BO> list = new LinkedList<>();
    int fetchSize = 1000;
    int holdTime;
    SaveContext sc;

    public <S extends Statement> boolean init(
        SaveContext sc, SqlExecutor<S> executor, int holdTimeSec) {
      this.sc = sc;
      this.holdTime = holdTimeSec;
      try {
        con = getConnectionSource().getConnection(holdTimeSec);
        S statement;
        this.statement = statement = executor.createStatement(con);
        resultEnum = executor.createResultEnumeration(statement);
        fetchNext();
      } catch (Exception e) {
        LOG.error(e);
        exception = e;
      }
      return exception == null;
    }

    @Override
    public void close() {
      try {
        if (rs != null) {
          rs.close();
          rs = null;
        }
        if (statement != null) {
          statement.close();
          statement = null;
        }
        if (resultEnum != null) {
          resultEnum.close();
          resultEnum = null;
        }
      } catch (SQLException e) {
        LOG.error(e);
      }
      try {
        if (con != null) {
          con.close();
          con = null;
        }
      } catch (SQLException e) {
        LOG.error(e);
      }
    }

    protected void fetchNext() throws Exception {
      List<PostLoader<BO>> postLoaders = new ArrayList<>();
      boolean doClose = false;
      while (list.size() < fetchSize) {
        if (resultEnum == null) {
          break;
        }
        if (resultEnum.isClosed()) {
          doClose = true;
          break;
        }
        if (rs == null) {
          rs = resultEnum.nextResultSet();
        }
        if (rs == null) {
          doClose = true;
          break;
        }
        while (list.size() < fetchSize) {
          if (rs.next()) {
            PostLoader<BO> postLoader = loadObject(sc, rs);
            postLoaders.add(postLoader);
            list.add(postLoader.getObject());
          } else {
            rs.close();
            rs = null;
            break;
          }
        }
      }
      if (doClose) {
        close();
      }
      if (!list.isEmpty()) {
        ConnectionSource connectionSource = getConnectionSource().withTimeout(holdTime);
        loadExtraAndPostLoad(connectionSource, list, postLoaders);
      }
    }

    @Override
    public boolean hasNext() {
      if (list.isEmpty()) {
        try {
          fetchNext();
        } catch (Exception e) {
          LOG.error(e);
          exception = e;
        }
      }
      return !list.isEmpty();
    }

    @Override
    public BO next() {
      if (exception != null) {
        throw new RuntimeException(exception);
      }
      if (!hasNext()) {
        throw new NoSuchElementException();
      }
      return list.remove(0);
    }

    @Override
    public void remove() {
      throw new UnsupportedOperationException("Method remove()");
    }
  }

  protected void cacheObject(BO obj) {
    if (obj == null) {
      LOG.error("Cannot cache nul object");
      return;
    }
    if (obj.isEditInstance()) {
      LOG.error("Cannot cache edit instance " + obj);
      return;
    }
    Cache<Id, BO> cache = getCache();
    cache.put(obj.getId(), obj);
  }

  protected final @NotNull List<BO> getObjects_SQL(SaveContext sc, String sql, boolean doCache) {
    return getObjects_SQL(sc, SqlExecutors.get(sql), doCache);
  }

  protected final @NotNull List<BO> getObjects_SQL(
      SaveContext sc, SqlStatement sql, boolean doCache) {
    return getObjects_SQL(sc, SqlExecutors.get(sql), doCache);
  }

  private @NotNull List<BO> getObjects_SQL(
      SaveContext sc, SqlExecutor<?> executor, boolean doCache) {
    try {
      List<BO> list = loadObjects_SQL(sc, executor);
      if (doCache) {
        for (int i = 0; i < list.size(); i++) {
          BO o = list.get(i);
          cacheObject(o);
        }
      }
      return list;
    } catch (Exception e) {
      LOG.error("Error loading " + getObjectType() + " " + executor, e);
      throwRuntimeException(e);
    }
    throw new InternalError(); // shouldn't get here
  }

  protected final List<BO> loadObjects_SQL(SaveContext sc, String sql) throws Exception {
    return loadObjects_SQL(sc, SqlExecutors.get(sql));
  }

  protected final List<BO> loadObjects_SQL(SaveContext sc, SqlStatement sql) throws Exception {
    return loadObjects_SQL(sc, SqlExecutors.get(sql));
  }

  private @NotNull List<BO> loadObjects_SQL(SaveContext sc, SqlExecutor<?> executor)
      throws Exception {
    return loadObjects_SQL(sc, executor, false);
  }

  protected @NotNull final List<BO> loadObjects_SQL_NoException(
      SaveContext sc, String sql, boolean bAddToCache) {
    return loadObjects_SQL_NoException(sc, SqlExecutors.get(sql), bAddToCache);
  }

  protected final @NotNull List<BO> loadObjects_SQL_NoException(
      SaveContext sc, SqlStatement sql, boolean bAddToCache) {
    return loadObjects_SQL_NoException(sc, SqlExecutors.get(sql), bAddToCache);
  }

  private @NotNull List<BO> loadObjects_SQL_NoException(
      SaveContext sc, SqlExecutor<?> executor, boolean bAddToCache) {
    List<BO> list = new ArrayList<>();
    for (int iTry = 0; iTry < LOAD_OBJECT_MAX_TRY_COUNT; iTry++) {
      try {
        loadObjects_SQL(sc, list, executor, bAddToCache);
      } catch (Exception e) {
        if (SQLUtil.doRerunSQL(e)) {
          list.clear();
          continue;
        }
        throwRuntimeException(e);
      }
      break;
    }
    return list;
  }

  public static int LOAD_OBJECT_MAX_TRY_COUNT = 5;

  protected @NotNull List<BO> loadObjects_SQL(SaveContext sc, String sql, boolean bAddToCache)
      throws Exception {
    return loadObjects_SQL(sc, SqlExecutors.get(sql), bAddToCache);
  }

  protected @NotNull List<BO> loadObjects_SQL(SaveContext sc, SqlStatement sql, boolean bAddToCache)
      throws Exception {
    return loadObjects_SQL(sc, SqlExecutors.get(sql), bAddToCache);
  }

  private @NotNull List<BO> loadObjects_SQL(
      SaveContext sc, SqlExecutor<?> executor, boolean bAddToCache) throws Exception {
    List<BO> list = new ArrayList<>();
    boolean openKeys = false;
    for (int iTry = 0; iTry < LOAD_OBJECT_MAX_TRY_COUNT; iTry++) {
      try {
        loadObjects_SQL(sc, list, executor, bAddToCache, openKeys);
      } catch (Exception e) {
        if (SQLUtil.doRerunSQL(e)) {
          list.clear();
          openKeys = false;
          continue;
        } else if (SQLUtil.encryptionKeyNotOpen(e) && iTry < (LOAD_OBJECT_MAX_TRY_COUNT - 1)) {
          openKeys = true;
          continue;
        }
        throw e;
      }
      break;
    }
    return list;
  }

  protected final void loadObjects_SQL(
      SaveContext sc, List<BO> list, String sql, boolean bAddToCache) throws Exception {
    loadObjects_SQL(sc, list, SqlExecutors.get(sql), bAddToCache);
  }

  protected final void loadObjects_SQL(
      SaveContext sc, List<BO> list, SqlStatement sql, boolean bAddToCache) throws Exception {
    loadObjects_SQL(sc, list, SqlExecutors.get(sql), bAddToCache);
  }

  private <S extends Statement> void loadObjects_SQL(
      SaveContext sc, List<BO> list, SqlExecutor<S> executor, boolean bAddToCache, boolean openKeys)
      throws SQLException, Exception {

    List<PostLoader<BO>> postLoaders = new ArrayList<>();
    ConnectionSource connectionSource = getConnectionSource();
    try (Connection c = connectionSource.getConnection();
        S statement = executor.createStatement(c)) {
      if (openKeys) {
        SQLUtil.openEncryptionKeys(c);
      }
      ResultEnumeration resultEnum = executor.createResultEnumeration(statement);
      ResultSet rs;
      while ((rs = resultEnum.nextResultSet()) != null) {
        while (rs.next()) {
          PostLoader<BO> postLoader = loadObject(sc, rs);
          postLoaders.add(postLoader);
          list.add(postLoader.getObject());
        }
        rs.close();
      }
    }
    if (!list.isEmpty()) {
      loadExtraAndPostLoad(connectionSource, list, postLoaders);
    }

    if (bAddToCache) {
      Cache<Id, BO> cache = getCache();
      for (int i = 0; i < list.size(); i++) {
        BO o = list.get(i);
        cache.put(o.getId(), o);
      }
    }
  }

  protected final BO getObject_SQL(SaveContext sc, String sql) {
    BO o = getObject_SQL(sc, sql, true);
    return o;
  }

  protected final BO getObject_SQL(SaveContext sc, SqlStatement sql) {
    return getObject_SQL(sc, sql, true);
  }

  protected final BO getObject_SQL(SaveContext sc, String sql, boolean doCache) {
    try {
      BO o = loadObject_SQL(sc, sql);
      if (o != null && doCache) {
        cacheObject(o);
      }
      return o;
    } catch (Exception e) {
      LOG.error("Error loading " + getObjectType() + " " + sql, e);
      throwRuntimeException(e);
    }
    throw new InternalError(); // shouldn't get here
  }

  protected final BO getObject_SQL(SaveContext sc, SqlStatement sql, boolean doCache) {
    try {
      BO o = loadObject_SQL(sc, sql);
      if (o != null && doCache) {
        cacheObject(o);
      }
      return o;
    } catch (Exception e) {
      LOG.error("Error loading " + getObjectType() + " " + sql, e);
      throwRuntimeException(e);
    }
    throw new InternalError(); // shouldn't get here
  }

  protected final BO loadObject_SQL_NoException(SaveContext sc, String sql) {
    return loadObject_SQL_NoException(sc, SqlExecutors.get(sql));
  }

  protected final BO loadObject_SQL_NoException(SaveContext sc, SqlStatement sql) {
    return loadObject_SQL_NoException(sc, SqlExecutors.get(sql));
  }

  private BO loadObject_SQL_NoException(SaveContext sc, SqlExecutor<?> executor) {
    try {
      return loadObject_SQL(sc, executor);
    } catch (Exception e) {
      LOG.error(e);
      throwRuntimeException(e);
    }
    throw new InternalError(); // shouldn't get here
  }

  protected final BO loadObject_SQL(SaveContext sc, String sql) throws Exception {
    return loadObject_SQL(sc, SqlExecutors.get(sql));
  }

  protected final BO loadObject_SQL(SaveContext sc, SqlStatement sql) throws Exception {
    return loadObject_SQL(sc, SqlExecutors.get(sql));
  }

  private <S extends Statement> BO loadObject_SQL(SaveContext sc, SqlExecutor<S> executor)
      throws Exception {
    PostLoader<BO> postLoader = null;
    boolean hasMore = false;
    ConnectionSource connectionSource = getConnectionSourceForLoading();
    boolean openKeys = false;
    for (int iTry = 0; iTry < LOAD_OBJECT_MAX_TRY_COUNT; iTry++) {
      try (Connection c = connectionSource.getConnection();
          S statement = executor.createStatement(c)) {
        if (openKeys) {
          SQLUtil.openEncryptionKeys(c);
        }
        ResultSet rs = executor.executeQuery(statement);
        if (rs.next()) {
          postLoader = loadObject(sc, rs);
          hasMore = rs.next();
        }
        try {
          rs.close();
        } catch (Exception e) {
          LOG.error("Could not close ResultSet", e);
        }
        break;
      } catch (Exception e) {
        if (SQLUtil.doRerunSQL(e)) {
          openKeys = false;
          continue;
        } else if (SQLUtil.encryptionKeyNotOpen(e) && iTry < (LOAD_OBJECT_MAX_TRY_COUNT - 1)) {
          openKeys = true;
          continue;
        } else {
          throw e;
        }
      }
    }
    if (hasMore) {
      throw new SQLException("Query returned more than one row " + executor);
    }
    BO obj = null;
    if (postLoader != null) {
      obj = postLoader.getObject();
      List<BO> list = Collections.singletonList(obj);
      List<PostLoader<BO>> postLoaders = Collections.singletonList(postLoader);
      loadExtraAndPostLoad(connectionSource, list, postLoaders);
    }
    return obj;
  }

  private void loadExtraAndPostLoad(
      ConnectionSource connectionSource, List<BO> objects, List<PostLoader<BO>> postLoaders)
      throws Exception {
    if (canLoadMultiObjectEx && Experiment.MULTI_OBJECT_EX.isEnabled()) {
      loadObjectEx(objects);
    }
    if (canLoadMultiObjectEDField && Experiment.MULTI_OBJECT_ED_FIELD.isEnabled()) {
      loadEffectiveDatedFields(objects);
    } else {
      for (BO obj : objects) {
        loadEffectiveDatedFields(Collections.singletonList(obj));
      }
    }
    var extraDataLoaders = getExtraDataLoaders();
    if (!extraDataLoaders.isEmpty()) {
      for (var extraDataLoader : extraDataLoaders) {
        loadExtraData(extraDataLoader, objects);
      }
    } else {
      try (Connection connection = connectionSource.getConnection()) {
        for (BO obj : objects) {
          loadExtraData(obj, connection);
        }
      }
    }
    for (PostLoader<BO> postLoader : postLoaders) {
      postLoader.load();
    }
    for (BO obj : objects) {
      postLoadObject(obj);
    }
  }

  /**
   * This method is only meant to be used in this class for methods that return an Object instead of
   * a String or SqlStatement, like getObjectsSelectSql().
   *
   * <p>Protected or public methods that execute SQL should have versions that accept either a
   * String or SqlStatement, and never Object. This is for compile-time type safety.
   *
   * @param sql an Object which should be either a String or SqlStatement
   * @return a SqlExecutor if sql is a String or SqlStatement, null otherwise
   */
  private SqlExecutor<?> toExecutor(Object sql) {
    if (sql == null) {
      return null;
    }
    SqlExecutor<?> executor;
    if (sql instanceof String) {
      executor = SqlExecutors.get((String) sql);
    } else if (sql instanceof SqlStatement) {
      executor = SqlExecutors.get((SqlStatement) sql);
    } else {
      getLogger().error("Invalid sql object type: " + sql.getClass().getName());
      return null;
    }
    return executor;
  }

  protected abstract String getObjectSelectSqlFields();

  protected abstract Object getObjectSelectSql(SaveContext sc, Id id);

  protected abstract BO newObjectInstance();

  private final PostLoader<BO> loadObject(SaveContext sc, ResultSet rs) throws Exception {
    BO obj = newObjectInstance();
    PostLoader<BO> postLoader = loadObjectWithPostLoader(sc, obj, rs);
    if (postLoader == null) {
      loadObject(sc, obj, rs);
      postLoader = PostLoader.forLoadedObject(obj);
      /*
       * If there is no PostLoader and loadObject(sc, obj, rs) is called, obj
       * is expected to be fully loaded and marked as either saved or deleted.
       */
    }
    if (obj.getObjectState().equals(ObjectState.NULL)) {
      getLogger().error("Object still in NULL state " + obj); // ???
    }
    return postLoader;
  }

  protected PostLoader<BO> loadObjectWithPostLoader(SaveContext sc, BO obj, ResultSet rs)
      throws Exception {
    return null;
  }

  protected abstract void loadObject(SaveContext sc, BO obj, ResultSet rs) throws Exception;

  private static class Holder<T> {
    public final T value;

    public Holder(T value) {
      this.value = value;
    }
  }

  // a Holder class is needed since EffectiveDatedParamsContainer may be null
  private volatile Holder<EffectiveDatedParamsContainer> effectiveDatedParamsContainerHolder;

  protected EffectiveDatedParamsContainer getEffectiveDatedParamsContainer() {
    Holder<EffectiveDatedParamsContainer> holder = effectiveDatedParamsContainerHolder;
    if (holder == null) {
      synchronized (this) {
        holder = effectiveDatedParamsContainerHolder;
        if (holder == null) {
          BO o = newObjectInstance();
          EffectiveDatedParamsContainer container = o.getEffectiveDatedParamsContainer();
          effectiveDatedParamsContainerHolder = holder = new Holder<>(container);
        }
      }
    }
    return holder.value;
  }

  private TypeEnumeration<Integer> objectFieldEnum;

  protected TypeEnumeration<Integer> getObjectFields() {
    if (objectFieldEnum == null) {
      BO o = newObjectInstance();
      if (o == null) {
        return TypeEnumeration.EMPTY;
      }
      objectFieldEnum = o.getObjectFields();
    }
    return objectFieldEnum;
  }

  public Set<String> getObjectFieldNames() {
    return getObjectFields().keySet();
  }

  public List<String> getObjectExtraFieldNames() {
    Cache<String, List<String>> cache = getObjectExtraFieldNamesCache();
    List<String> ret = cache.get("ALL");
    if (ret != null) {
      return ret;
    }

    StringBuilder sql = new StringBuilder();
    String fullTableName =
        escapeIdentifier(this.getExtraInfoProvider().getExtraInfoDatabase())
            + ".dbo."
            + escapeIdentifier(this.getExtraInfoProvider().getExtraInfoTable());
    sql.append("select a.FieldId from ");
    sql.append(fullTableName + " a with(nolock)");
    if (this.getExtraInfoProvider().isObjectTypeRequired()) {
      sql.append(" where a.ObjectTypeId=?");
      sql.append(" group by a.ObjectTypeId, a.FieldId");
    } else {
      sql.append(" group by a.FieldId");
    }

    SqlBuilder sqlBuilder = SqlBuilder.query(sql.toString());
    if (this.getExtraInfoProvider().isObjectTypeRequired()) {
      sqlBuilder.add(getObjectTypeId());
    }

    List<Integer> list =
        SQLUtil.getList(
            getConnectionSource(), sqlBuilder.toSqlStatement(), rs -> SQLUtil.getInteger(rs, 1));

    List<String> strings = Program.getStringsFromIds(list);
    ret = ExtraInfoBadStrings.removeBadStrings(getLogger(), getObjectType(), strings);

    cache.put("ALL", ret);
    return ret;
  }

  ///////////////
  static class SqlList extends ArrayList<Object> {
    private static final long serialVersionUID = -8611061011824137497L;
  }

  protected Object appendSQLs(Object appendTo, Object appendWhat) {
    if (appendTo == null && appendWhat == null) {
      return null;
    }
    if (appendTo == null) {
      return appendWhat;
    }
    if (appendWhat == null) {
      return appendTo;
    }

    SqlList list = null;
    if (appendTo instanceof SqlList) {
      list = (SqlList) appendTo;
    } else {
      list = new SqlList(); // LinkedList() ?? may be better performance
      appendSQLs(list, appendTo);
    }

    if (appendWhat instanceof Collection) {
      list.addAll((Collection<?>) appendWhat);
    } else {
      list.add(appendWhat);
    }

    return list;
  }

  public boolean unfoldSql(List<Object> SQL, Object newSQL) {
    if (newSQL == null) {
      return false;
    }
    int sizeBefore = SQL.size();
    LinkedList<Object> queue = new LinkedList<>(); // preserver the order
    queue.add(newSQL);

    while (!queue.isEmpty()) {
      Object addSQL = queue.removeFirst();
      if (addSQL instanceof String) {
        SQL.add(addSQL);
      } else if (addSQL instanceof SqlStatement) {
        SQL.add(addSQL);
      } else if (addSQL instanceof Collection) {
        Collection<?> l = (Collection<?>) addSQL;
        queue.addAll(0, l);
      } else {
        // myLog.error("Invalid SQL Object type " + addSQL);
        return false;
      }
    }
    return sizeBefore < SQL.size();
  }

  ////////////////////////////////////////////////////////////////////////////

  public Id parseId(int l) {
    if (l < 0) {
      return null;
    }
    return parseId((long) l);
  }

  public Id parseId(long l) {
    if (l < 0) {
      return null;
    }
    Id id = new ObjectId(this, l);
    return id;
  }

  public Id parseId(ResultSet rs, int iRS) throws SQLException {
    long l = rs.getLong(iRS);
    if (l < 0 || rs.wasNull()) {
      return null;
    }
    return parseId(l);
  }

  public Id parseId(ResultSet rs, String columnName) throws SQLException {
    long l = rs.getLong(columnName);
    if (l < 0 || rs.wasNull()) {
      return null;
    }
    return parseId(l);
  }

  public Id parseId(String _s, ObjectHome<?> h1, ObjectHome<?> h2) {
    if (StringUtils.isBlank(_s)) {
      return null;
    }
    String s[] = StringUtils.splitString(_s, ",|");
    if (s == null || s.length == 0) {
      return null;
    }
    if (s.length != 2) {
      throw new IllegalArgumentException(Arrays.toString(s) + " " + h1 + " " + h2);
    }
    Id id1 = h1.parseId(s[0]);
    Id id2 = h2.parseId(s[1]);
    RelId ret = new RelId(this, id1, id2);
    return ret;
  }

  public Id parseIdFromSQL(String sql) {
    Object o = SQLUtil.getObject(getConnectionSource(), sql, null);
    return o == null ? null : parseId(o);
  }

  public Id parseIdFromSQL(SqlStatement sql) {
    Object o = SQLUtil.getObject(getConnectionSource(), sql, null);
    return o == null ? null : parseId(o);
  }

  public List<Id> parseIds(String ids[]) {
    List<Id> ret = new ArrayList<>();
    parseIds(ret, ids);
    return ret;
  }

  public List<Id> parseIds(List<?> l) {
    List<Id> ret = new ArrayList<>(l.size());
    for (int i = 0; i < l.size(); i++) {
      Id id = parseId(l.get(i));
      ret.add(id);
    }
    return ret;
  }

  public void parseIds(Collection<Id> c, String ids[]) {
    if (ids == null || ids.length == 0) {
      return;
    }
    for (int i = 0; i < ids.length; i++) {
      c.add(parseId(ids[i]));
    }
  }

  public final @NotNull List<Id> parseIdsFromSQL_v2(String sql) {
    List<Id> list = new ArrayList<>();
    parseIdsFromSQL_v2(list, sql);
    return list;
  }

  public final @NotNull List<Id> parseIdsFromSQL_v2(SqlStatement sql) {
    List<Id> list = new ArrayList<>();
    parseIdsFromSQL_v2(list, sql);
    return list;
  }

  public final @NotNull <C extends Collection<Id>> C parseIdsFromSQL_v2(
      Supplier<C> supplier, String sql) {
    C collection = Objects.requireNonNull(supplier.get());
    parseIdsFromSQL_v2(collection, sql);
    return collection;
  }

  public final @NotNull <C extends Collection<Id>> C parseIdsFromSQL_v2(
      Supplier<C> supplier, SqlStatement sql) {
    C collection = Objects.requireNonNull(supplier.get());
    parseIdsFromSQL_v2(collection, sql);
    return collection;
  }

  public void parseIdsFromSQL_v2(Collection<Id> col, String sql) {
    SQLUtil.getIds(getConnectionSource(), sql, col, this);
  }

  public void parseIdsFromSQL_v2(Collection<Id> col, SqlStatement sql) {
    SQLUtil.getIds(getConnectionSource(), sql, col, this);
  }

  public List<Id> parseIdsFromString(String ids, String del) {
    List<Id> ret = new ArrayList<>();
    parseIdsFromString(ret, ids, del);
    return ret;
  }

  public int parseIdsFromString(Collection<Id> col, String ids, String del) {
    if (StringUtils.isBlank(ids)) {
      return 0;
    }
    int count = 0;
    StringTokenizer st = new StringTokenizer(ids, del);
    while (st.hasMoreTokens()) {
      Id id = parseId(st.nextToken());
      if (id != null) {
        col.add(id);
        count++;
      }
    }
    return count;
  }

  public Id parseId(Object o) {
    if (o == null) {
      return null;
    }
    if (o instanceof Id) {
      Id id = (Id) o;
      if (id.getBaseObjectHome().equals(this.getRootHome())) {
        return id;
      }
      this.getLogger()
          .error("Wrong id type " + id.toFullString() + ", expected " + this.getRootHome());
      return null;
    }
    if (o instanceof RealId) {
      RealId id = (RealId) o;
      if (id.getObjectHome().getRootHome().equals(this.getRootHome())) {
        return id.getId();
      }
      this.getLogger().error("Wrong id type " + id + ", expected " + this.getRootHome());
      return null;
    }
    return parseId(o.toString());
  }

  public Id parseId(String s) {

    if (s == null) {
      return null;
    }

    s = s.trim();

    if (StringUtils.isBlank(s) || "null".equalsIgnoreCase(s)) {
      return null;
    }

    long l = -1;

    try {
      l = Long.parseLong(s);
    } catch (Exception e) {
      LOG.error("Invalid {} ID [ {} ] was passed as a parameter.", type, s, e);
    }
    return parseId(l);
  }

  public static ZDate getDate(ResultSet rs, int pos) throws SQLException {
    return SQLUtil.getDate(rs, pos);
  }

  public static ZDate getDate(ResultSet rs, String columnName) throws SQLException {
    return SQLUtil.getDate(rs, columnName);
  }

  public static TimeOfDay getTimeOfDayFromIntValue(ResultSet rs, int pos) throws SQLException {
    int i = rs.getInt(pos);
    if (rs.wasNull()) {
      return null;
    }
    return TimeOfDay.parseFromIntValue(i);
  }

  public static Boolean getBoolean(ResultSet rs, int pos) throws SQLException {
    int i = rs.getInt(pos);
    if (rs.wasNull()) {
      return null;
    }
    return i == 0 ? Boolean.FALSE : Boolean.TRUE;
  }

  public static Money getMoney(ResultSet rs, int pos) throws SQLException {
    long l = rs.getLong(pos);
    if (rs.wasNull()) {
      return null;
    }
    if (l == 0) {
      return Money.ZERO;
    }
    return new Money(l);
  }

  public static Money getMoney(ResultSet rs, String columnaName) throws SQLException {
    long l = rs.getLong(columnaName);
    if (rs.wasNull()) {
      return null;
    }
    if (l == 0) {
      return Money.ZERO;
    }
    return new Money(l);
  }

  public static int getInt(ResultSet rs, int pos) throws SQLException {
    int i = rs.getInt(pos);
    return i;
  }

  public static Long getLong(ResultSet rs, int pos) throws SQLException {
    long l = rs.getLong(pos);
    if (rs.wasNull()) {
      return null;
    }
    return Util.primToObj(l);
  }

  public static Double getDouble(ResultSet rs, int pos) throws SQLException {
    double l = rs.getDouble(pos);
    if (rs.wasNull()) {
      return null;
    }
    return Util.primToObj(l);
  }

  public static Integer getInteger(ResultSet rs, int pos) throws SQLException {
    int l = rs.getInt(pos);
    if (rs.wasNull()) {
      return null;
    }
    return Util.primToObj(l);
  }

  public static Boolean getBooleanObj(ResultSet rs, int pos) throws SQLException {
    int i = rs.getInt(pos);
    if (rs.wasNull()) {
      return null;
    }
    if (i == 0) {
      return Boolean.FALSE;
    }
    return Boolean.TRUE;
  }

  public static Percent getPercent(ResultSet rs, int pos) throws SQLException {
    long l = rs.getLong(pos);
    if (rs.wasNull()) {
      return null;
    }
    if (l == 0) {
      return Percent.ZERO;
    }
    return new Percent(l);
  }

  public static Percent getPercent(ResultSet rs, String columnLabel) throws SQLException {
    long l = rs.getLong(columnLabel);
    if (rs.wasNull()) {
      return null;
    }
    if (l == 0) {
      return Percent.ZERO;
    }
    return new Percent(l);
  }

  public static Quantity getQuantity(ResultSet rs, int pos) throws SQLException {
    long l = rs.getLong(pos);
    if (rs.wasNull()) {
      return null;
    }
    if (l == 0) {
      return Quantity.ZERO;
    }
    return new Quantity(l);
  }

  public static ZTimestamp getTimestamp(ResultSet rs, int pos) throws SQLException {
    return getTimestamp(rs, pos, Types.TIMESTAMP, ZTimeZones.getSystemTimeZone());
  }

  public static long getTimestampMS(ResultSet rs, int pos, int dataType, ZTimeZone tz)
      throws SQLException {
    ZTimestamp t = getTimestamp(rs, pos, dataType, tz);
    if (t == null) {
      return -1;
    }
    return t.getTimeInMillis();
  }

  public static ZTimestamp getTimestamp(ResultSet rs, int pos, int dataType, ZTimeZone tz)
      throws SQLException {
    return SQLUtil.getTimestamp(rs, pos, dataType, tz);
  }

  private ObjectModelListener objListener = ObjectModelListener.NULL;

  static class ObjectModelListenerWrapper implements ObjectModelListener {
    ObjectModelListenerWrapper(ObjectHome<?> _objectHome, ObjectModelListener _l) {
      l = Objects.requireNonNull(_l, "Invalid Listener");
      objectHome = _objectHome;
    }

    ObjectModelListener l;
    ObjectHome<?> objectHome;

    @Override
    public void newObjectCreated(BaseObject<?> o) {
      try {
        l.newObjectCreated(o);
      } catch (Exception e) {
        objectHome.getLogger().error(e);
      }
    }

    @Override
    public void addedToTransaction(BaseObject<?> o, DbTransaction t) {
      try {
        l.addedToTransaction(o, t);
      } catch (Exception e) {
        objectHome.getLogger().error(e);
      }
    }

    @Override
    public boolean objectPreSave(BaseObject<?> o, DbTransaction t) {
      boolean b = false;
      try {
        b = l.objectPreSave(o, t);
      } catch (Exception e) {
        objectHome.getLogger().error(e);
      }
      if (!b) {
        objectHome
            .getLogger()
            .error(
                "objListener.objectPreSave()=false,"
                    + objectHome.toString()
                    + ","
                    + o.toDebugString()
                    + ", "
                    + l);
      }
      return b;
    }

    @Override
    public void objectPostSave(BaseObject<?> o, DbTransaction t) {
      try {
        l.objectPostSave(o, t);
      } catch (Exception e) {
        objectHome.getLogger().error(e);
      }
    }

    @Override
    public boolean objectPreDelete(BaseObject<?> o, DbTransaction t) {
      boolean b = false;
      try {
        b = l.objectPreDelete(o, t);
      } catch (Exception e) {
        objectHome.getLogger().error(e);
      }
      if (!b) {
        objectHome
            .getLogger()
            .error(
                "objListener.objectPreDelete()=false,"
                    + objectHome.toString()
                    + ","
                    + o.toDebugString()
                    + ", "
                    + l);
      }
      return b;
    }

    @Override
    public void objectPostDelete(BaseObject<?> o, DbTransaction oldTrans) {
      try {
        l.objectPostDelete(o, oldTrans);
      } catch (Exception e) {
        objectHome.getLogger().error(e);
      }
    }

    @Override
    public void objectLoaded(BaseObject<?> o) {
      try {
        l.objectLoaded(o);
      } catch (Exception e) {
        // ???
        objectHome.getLogger().error(e);
      }
    }

    @Override
    public void processBroadcastMessage(String msg, String prm) {
      try {
        l.processBroadcastMessage(msg, prm);
      } catch (Exception e) {
        objectHome.getLogger().error(msg + ":" + prm, e);
      }
    }

    @Override
    public boolean equals(Object o) {
      if (this == o) {
        return true;
      }
      if (o instanceof ObjectModelListenerWrapper) {
        ObjectModelListenerWrapper lw = (ObjectModelListenerWrapper) o;
        return this.l.equals(lw.l);
      }
      return false;
    }

    @Override
    public int hashCode() {
      return l.hashCode();
    }

    @Override
    public boolean reloadCode() {
      return l.reloadCode();
    }
  }

  public void addObjectListener(String listenerClassName) {
    WithSpanObjectModelListener listener;
    //ObjectModelListenerReloadable listener;
    try {
      //listener = new ObjectModelListenerReloadable(listenerClassName);
      listener = new WithSpanObjectModelListener(listenerClassName);
    } catch (Exception e) {
      getLogger().error("Failed to attach listener " + listenerClassName + " to " + this, e);
      return;
    }
    addObjectModelListener(listener);
  }

  public synchronized void addObjectModelListener(ObjectModelListener l) {
    l = new ObjectModelListenerWrapper(this, l);
    if (!ObjectModelListener.Multicaster.contains(objListener, l)) {
      objListener = ObjectModelListener.Multicaster.add(objListener, l);
    }
  }

  public boolean doObjectModelListeners_reloadCode() {
    return objListener.reloadCode();
  }

  public synchronized List<ObjectModelListener> getObjectModelListeners() {
    List<ObjectModelListener> list = ObjectModelListener.Multicaster.getListeners(objListener);
    for (int i = 0; i < list.size(); i++) {
      ObjectModelListener l = list.get(i);
      if (l instanceof ObjectModelListenerWrapper) {
        l = ((ObjectModelListenerWrapper) l).l;
        list.set(i, l);
      }
    }
    return list;
  }

  public synchronized void removeObjectModelListener(ObjectModelListener l) {
    ObjectModelListenerWrapper lw =
        l instanceof ObjectModelListenerWrapper
            ? (ObjectModelListenerWrapper) l
            : new ObjectModelListenerWrapper(this, l);
    if (lw.objectHome == this) {
      objListener = ObjectModelListener.Multicaster.remove(objListener, l);
    } else {
      throw new RuntimeException(
          "Foreign ObjectModelListener " + lw + "," + lw.objectHome + "," + this);
    }
  }

  // called from BaseObject.addedToTransactionObject
  final void addedToTransactionObject(DbTransaction trans, BO obj) {
    addedToTransaction(trans, obj);
    objListener.addedToTransaction(obj, trans);
  }

  protected boolean addedToTransaction(DbTransaction trans, BO obj) {
    return true;
  }

  // called from BaseObject.preSaveObject
  final boolean preSaveObject(DbTransaction trans, BO obj) {
    try {
      if (!preSave(trans, obj)) {
        getLogger().error("preSave()=false," + this.toString() + "," + obj.toDebugString());
        return false;
      }
    } catch (Exception e) {
      LOG.error("preSave()," + this.toString() + "," + obj.toDebugString(), e);
      return false;
    }
    try {
      if (!objListener.objectPreSave(obj, trans)) {
        return false;
      }
    } catch (Exception e) {
      LOG.error("objListener.objectPreSave," + this.toString() + "," + obj.toDebugString(), e);
      return false;
    }
    return true;
  }

  // called from BaseObject.preDeleteObject
  final boolean preDeleteObject(DbTransaction trans, BO obj) {
    try {
      if (!preDelete(trans, obj)) {
        getLogger().error("preDelete()=false," + this.toString() + "," + obj.toDebugString());
        return false;
      }
    } catch (Exception e) {
      LOG.error("preDelete()," + this.toString() + "," + obj.toDebugString(), e);
      return false;
    }
    try {
      if (!objListener.objectPreDelete(obj, trans)) {
        return false;
      }
    } catch (Exception e) {
      LOG.error("objListener.objectPreDelete," + this.toString() + "," + obj.toDebugString(), e);
      return false;
    }
    return true;
  }

  final void postSaveObject(BO obj, DbTransaction trans) {
    // called from BaseObject.postSaveObject
    try {
      postSave(obj, trans);
    } catch (Exception e) {
      LOG.error("postSave " + obj, e);
    }
    try {
      objListener.objectPostSave(obj, trans);
    } catch (Exception e) {
      LOG.error("objListener.objectPostSave " + obj, e);
    }
  }

  final void postDeleteObject(BO obj, DbTransaction oldTrans) {
    // called from BaseObject.postDeleteObject
    try {
      postDelete(obj, oldTrans);
    } catch (Exception e) {
      LOG.error("postDelete " + obj, e);
    }
    try {
      objListener.objectPostDelete(obj, oldTrans);
    } catch (Exception e) {
      LOG.error("objListener.objectPostDelete " + obj, e);
    }
  }

  protected boolean preSave(DbTransaction trans, BO obj) {
    return true;
  }

  protected boolean preDelete(DbTransaction trans, BO obj) {
    return true;
  }

  protected void postSave(BO obj, DbTransaction oldTran) {
    postSave(obj, oldTran.getSaveContext());
  }

  protected void postSave(BO obj, SaveContext sc) {}

  protected void postDelete(BO obj, DbTransaction oldTran) {
    postDelete(obj, oldTran.getSaveContext());
  }

  protected void postDelete(BO obj, SaveContext sc) {}

  final void postLoadObject(BO obj) {
    try {
      postLoad(obj);
    } catch (Exception e) {
      LOG.error("postLoad " + obj, e);
    }
    obj.postLoadObject();
    objListener.objectLoaded(obj);
  }

  protected void postLoad(BO obj) {}

  //TODO: change parameters to Id and DbTransaction tr
  protected Object getObjectDeleteSQL(Id id, SaveContext sc) {
    throw new RuntimeException("Method not implemented " + this.getClass().getName());
  }

  protected Object getObjectDeleteSQL(BO obj, DbTransaction tr) {
    return getObjectDeleteSQL(obj.getId(), tr.getSaveContext());
  }

  protected Object getObjectSaveSQL(BO obj, DbTransaction tr) {
    SaveContext sc = tr.getSaveContext();
    Object o = getObjectSaveSQL(obj, sc);
    return o;
  }

  protected Object getObjectExSaveSQL(BO obj, DbTransaction tr) {
    SaveContext sc = tr.getSaveContext();
    List<String> l =
        getObjectExInfoSaveSQL(
            obj, escapeIdentifier(this.getExtraInfoProvider().getExtraInfoStorage()), sc);
    if (l == null || l.size() == 0) {
      return null;
    }
    return l;
  }

  protected Object getObjectSaveSQL(BO obj, SaveContext sc) {
    throw new UnsupportedOperationException("Method not implemented");
  }

  protected Object getObjectImportDeleteSQL(BO obj, DbTransaction tr) {
    return getObjectDeleteSQL(obj, tr);
  }

  protected Object getObjectImportSaveSQL(BO obj, DbTransaction tr) {
    return getObjectSaveSQL(obj, tr);
  }

  public static final boolean equals(String s1, String s2) {
    if (s1 == null && s2 == null) {
      return true;
    }
    if (s1 == null || s2 == null) {
      return false;
    }
    return (s1.equals(s2));
  }

  public static final boolean equals(int i1, int i2) {
    return (i1 == i2);
  }

  public static final boolean equals(long l1, long l2) {
    return (l1 == l2);
  }

  public static final boolean equals(float l1, float l2) {
    return (l1 == l2) || (Float.isNaN(l1) && Float.isNaN(l2));
  }

  public static final boolean equals(double l1, double l2) {
    return (l1 == l2) || (Double.isNaN(l1) && Double.isNaN(l2));
    // ?? better ??  Double.doubleToLongBits(l1) == Double.doubleToLongBits(l2)
  }

  public static final boolean equals(boolean b1, boolean b2) {
    return (b1 == b2);
  }

  public static final boolean equals(Long l1, Long l2) {
    if (l1 == null && l2 == null) {
      return true;
    }
    if (l1 == null || l2 == null) {
      return false;
    }
    return (l1.equals(l2));
  }

  public static final boolean equals(Object o1, Object o2) {
    if (o1 == null && o2 == null) {
      return true;
    }
    if (o1 == null || o2 == null) {
      return false;
    }
    return (o1.equals(o2));
  }

  protected List<String> getObjectExInfoSaveSQL(BO newObj, String spName, SaveContext sc) {
    BO oldObj = newObj.getPrevObjInstance();
    ObjectProperties newData = null;
    ObjectProperties oldData = null;

    if (oldObj != null && oldObj.wasExtraDataLoaded()) {
      oldData = oldObj.getExtraData();
    }
    if (newObj.wasExtraDataLoaded()) {
      newData = newObj.getExtraData();
    }

    if (newData != null && oldData == null && oldObj != null) {
      oldData = oldObj.getExtraData();
    }

    if (newData == null && oldData == null) {
      return Collections.emptyList();
    }

    Id domainId = null;
    if (newObj instanceof BaseCompanyObject) {
      domainId = ((BaseCompanyObject<?>) newObj).getCompanyId();
    } else if (newObj instanceof Company) {
      domainId = ((Company) newObj).getId();
    }

    return getExtraDataSaveSQL(domainId, newObj.getId(), newData, oldData, spName, sc);
  }

  protected final List<String> getExtraDataSaveSQL(
      Id domainId,
      Id objId,
      ObjectProperties newData,
      ObjectProperties oldData,
      String spName,
      SaveContext sc) {
    LinkedList<String> retValues = new LinkedList<>();
    Set<String> allIds = new HashSet<>();
    if (newData != null) {
      allIds.addAll(newData.getAllPropertyNames());
    }
    if (oldData != null) {
      allIds.addAll(oldData.getAllPropertyNames());
    }

    for (String fieldName : allIds) {
      String dataType = "String";
      ObjectProperty oldProp = (oldData == null) ? null : oldData.getProperty(fieldName);
      ObjectProperty newProp = (newData == null) ? null : newData.getProperty(fieldName);
      if (newProp != null) {
        dataType = newProp.getDataType();
      } else if (oldProp != null) {
        dataType = oldProp.getDataType();
      }

      String oldVal = oldProp == null ? null : oldProp.getValue();
      String newVal = newProp == null ? null : newProp.getValue();
      if (!equals(oldVal, newVal)) {
        retValues.add(getExtraSaveSQL(spName, domainId, objId, fieldName, newVal, dataType, sc));
      }
    }
    return retValues;
  }

  protected final String getExtraSaveSQL(
      String spName,
      Id domainId,
      Id objId,
      String fildName,
      String val,
      String dataType,
      SaveContext sc) {
    StringBuffer sql = new StringBuffer();
    sql.append("exec ").append(spName).append(" ");
    sql.append(sc.getSessionId()).append(",");
    sql.append(sc.getUserId()).append(",");
    if (domainId != null) {
      sql.append(domainId).append(",");
    } else {
      sql.append("null,");
    }
    if (this.getExtraInfoProvider().isObjectTypeRequired()) {
      sql.append(SQLUtil.escapeSqlString(ObjectHome.this.type)).append(",");
    }
    sql.append(objId).append(",");
    sql.append(SQLUtil.escapeSqlString(fildName)).append(",");
    sql.append(SQLUtil.escapeSqlString(val)).append(",");
    sql.append(SQLUtil.escapeSqlString(dataType));
    return sql.toString();
  }

  protected final Object[] getObjectData(BO obj) {
    return obj.objData;
  }

  public List<Id> getListOfIds(ConnectionSource cSource, String sql, int col) {
    List<Id> ret = new ArrayList<>();
    getIds(cSource, ret, sql, col);
    return ret;
  }

  public Set<Id> getSetOfIds(ConnectionSource cSource, String sql, int col) {
    Set<Id> ret = new HashSet<>();
    getIds(cSource, ret, sql, col);
    return ret;
  }

  public boolean getIds(ConnectionSource cSource, Collection<Id> ret, String sql, int col) {
    if (getLogger().isDebug()) {
      getLogger().debug("getList: " + sql);
    }
    try (Connection c = cSource.getConnection();
        Statement s = c.createStatement(); // s.setFetchSize(10);
        ResultEnumeration rEnum = new ResultEnumeration(s, sql)) {
      ResultSet rs;
      while ((rs = rEnum.nextResultSet()) != null) {
        while (rs.next()) {
          Id id = parseId(rs, col);
          ret.add(id);
        }
      }
      return true;
    } catch (Exception e) {
      LOG.error("Could not load list ( {} )", sql, e);
      throwRuntimeException(e);
    }
    return false;
  }

  public void getMapOfIdsToListIds(
      ConnectionSource cSource,
      Map<Id, List<Id>> map,
      String sql,
      ObjectHome<?> keyIdHome,
      int keyCol,
      ObjectHome<?> valueIdHome,
      int valCol) {
    try (Connection c = cSource.getConnection();
        Statement s = c.createStatement();
        ResultSet rs = s.executeQuery(sql)) {
      while (rs.next()) {
        Id key = keyIdHome.parseId(rs, keyCol);
        Id val = valueIdHome.parseId(rs, valCol);
        if (key == null) {
          continue;
        }
        List<Id> ids = map.get(key);
        if (ids == null) {
          ids = new ArrayList<>(2);
          map.put(key, ids);
        }
        ids.add(val);
      }
    } catch (Exception e) {
      getLogger().error("Could not load MapOfIdsToListIds ( {} )", sql, e);
      throwRuntimeException(e);
    }
  }

  public final StringTemplate getObjectSqlTemplate(String templateName) {
    return BaseObjectSqlTemplateFactory.getInstance().getSqlTemplate(this, templateName);
  }

  protected static final long TEMP_ID_MIN = Long.MIN_VALUE + 100;
  protected static final long TEMP_ID_MAX = -999;
  protected long tempId = TEMP_ID_MAX;

  public TempObjectId getNewTempId() {
    long i;
    synchronized (this) {
      i = tempId;
      tempId = tempId - 1;
      if (tempId <= TEMP_ID_MIN) {
        tempId = TEMP_ID_MAX;
      }
    }
    TempObjectId id = new TempObjectId(this, i);
    return id;
  }

  public TempObjectId parseTempId(Object o) {
    if (o instanceof TempObjectId) {
      return (TempObjectId) o;
    }
    long i = StringUtils.parseLong(o, 0);
    if (i >= TEMP_ID_MIN && i <= TEMP_ID_MAX) {
      return new TempObjectId(this, i);
    }
    return null;
  }

  public RealId parseRealId(long l) {
    return new ObjectRealId(this, l);
  }

  public RealId parseRealId(Id id) {
    return id == null ? null : id.getRealId(this);
  }

  public RealId parseRealId(Object o) {
    return parseRealId(o, false);
  }

  public RealId parseRealId(Object o, boolean inclTemp) {
    if (o instanceof RealId) {
      return (RealId) o;
    }
    if (o instanceof Id) {
      return parseRealId((Id) o);
    }
    if (o == null) {
      return null;
    }
    long i = StringUtils.parseLong(o, 0);
    if (i > 0) {
      return parseRealId(i);
    }
    if (inclTemp && i >= TEMP_ID_MIN && i <= TEMP_ID_MAX) {
      return new TempObjectId(this, i);
    }
    return null;
  }

  public Id parseId(Object o, boolean inclTemp) {
    if (o instanceof Id) {
      return (Id) o;
    }
    if (o instanceof RealId) {
      return ((RealId) o).getId();
    }
    if (o == null) {
      return null;
    }

    long i = StringUtils.parseLong(o, 0);
    if (i > 0) {
      return parseId(i);
    }
    if (inclTemp && i >= TEMP_ID_MIN && i <= TEMP_ID_MAX) {
      return new TempObjectId(this, i);
    }
    return null;
  }

  /**
   * Gets the company Id if the BaseObject is a BaseCompanyObject. See also
   * CompanyObjectHome.getCompanyId(BO).
   *
   * <p>This would be cleaner if the method was called {@code getDomainId} since ObjectHome isn't
   * really supposed to have a concept of a "CompanyId", but practicality suggests using a clear
   * name for less confusion.
   *
   * <p>In the end, this method calls {@code BaseCompanyObject.getCompanyId()} where applicable
   * without having to do an explicit cast.
   *
   * @param obj
   * @return null by default, {@code obj.getCompanyId()} if obj is a BaseCompanyObject (see
   *     CompanyObjectHome)
   */
  protected Id getCompanyId(BO obj) {
    return null;
  }

  /**
   * Gets the company Ids for a collection of BaseCompanyObject. Returns null otherwise. See also
   * CompanyObjectHome.getCompanyIds(BO).
   *
   * <p>This would be cleaner if the method was called {@code getDomainIds} since ObjectHome isn't
   * really supposed to have a concept of a "CompanyId", but practicality suggests using a clear
   * name for less confusion.
   *
   * <p>In the end, this method calls {@code BaseCompanyObject.getCompanyId()} where applicable
   * without having to do an explicit cast.
   *
   * @param objs
   * @return null by default, a Set of {@code obj.getCompanyId()} if objs is a collection of
   *     BaseCompanyObject (see CompanyObjectHome)
   */
  protected Set<Id> getCompanyIds(Collection<BO> objs) {
    return null;
  }

  public ObjectHome<?> getParentHome() {
    return null;
  }

  public ObjectHome<?> getRootHome() {
    return this;
  }

  public List<BO> findObjectsBy(SaveContext sc, String by, Id rootId, String value) {
    List<Id> l = findObjectIdsBy(sc, by, rootId, value);
    if (l == null || l.size() == 0) {
      return Collections.emptyList();
    }
    return getObjectByIds(sc, l);
  }

  public List<Id> findObjectIdsBy(SaveContext sc, String by, Id rootId, String value) {
    throw new IllegalArgumentException(this.getObjectType() + ".findObjectIdsBy " + by);
  }

  public void sendBroadcastMessage(String msg, String prm) {
    String toSend = "HOME_BC:" + getObjectType() + ":" + msg;
    if (prm != null) {
      toSend += ":" + prm;
    }
    ChangeBroadcaster cb = Program.getChangeBroadcaster();
    if (cb != null) {
      cb.sendMessage(toSend, false);
    }
  }

  public final void processBroadcastMessageInternal(String _msg) {
    int indexOfC = _msg.indexOf(":");
    String msg = null;
    String prm = null;
    if (indexOfC != -1) {
      prm = _msg.substring(indexOfC + 1);
      msg = _msg.substring(0, indexOfC);
    } else {
      msg = _msg;
    }
    processBroadcastMessage(msg, prm);
    objListener.processBroadcastMessage(msg, prm);
  }

  public void processBroadcastMessage(String msg, String prm) {}

  public Comparator<BaseObject<?>> getComparatorById() {
    return new Comparator<BaseObject<?>>() {
      @Override
      public int compare(BaseObject<?> a, BaseObject<?> b) {
        Id aId = a.getId();
        Id bId = b.getId();
        return aId.compareTo(bId);
      }
    };
  }

  public Comparator<BaseObject<?>> getComparatorByDisplayName() {
    return new Comparator<BaseObject<?>>() {
      @Override
      public int compare(BaseObject<?> a, BaseObject<?> b) {
        String aName = a.getDisplayName();
        String bName = b.getDisplayName();
        return aName.compareTo(bName);
        // return String.CASE_INSENSITIVE_ORDER.equals(aName,bName);
      }
    };
  }

  public Comparator<BaseObject<?>> getObjectFieldComparator(final int fieldId) {
    return new Comparator<BaseObject<?>>() {
      @Override
      public int compare(BaseObject<?> a, BaseObject<?> b) {
        Object aName = a.getObjectFieldValue(fieldId);
        Object bName = b.getObjectFieldValue(fieldId);
        return ComparatorUtil.NULL.compare(aName, bName);
      }
    };
  }

  public Comparator<Id> getObjectIdFieldComparator(final int fieldId) {
    return new Comparator<Id>() {
      @Override
      public int compare(Id aId, Id bId) {
        BaseObject<?> a = getObject(SaveContext.UNKNOWN, aId);
        BaseObject<?> b = getObject(SaveContext.UNKNOWN, bId);
        Object aName = a.getObjectFieldValue(fieldId);
        Object bName = b.getObjectFieldValue(fieldId);
        return ComparatorUtil.NULL.compare(aName, bName);
      }
    };
  }

  public ObjectVersion getObjVersion(ResultSet rs, int iCol) throws SQLException {
    return SQLUtil.getObjectVersion(rs, iCol);
  }

  public BitSet64 getBitSet64(ResultSet rs, int iCol) throws SQLException {
    return BitSet64.getFromLong(rs.getLong(iCol));
  }

  public BitSet64 getBitSet64(ResultSet rs, String columnName) throws SQLException {
    return BitSet64.getFromLong(rs.getLong(columnName));
  }

  public Set<Id> getObjectIdsByType(SaveContext sc, String type) {
    throw new RuntimeException("Not Implemented");
  }

  public static void throwRuntimeException(Exception e) {
    RuntimeException re;
    if (e instanceof RuntimeException) {
      // according to java doc that should preserve original stacktrace
      re = (RuntimeException) e;
    } else {
      re = new RuntimeException(e);
    }
    throw re;
  }

  protected final Object getObjectDeleteSQL(BO o, SaveContext sc) {
    throw new NoSuchMethodError("NOT A VALID METHOD");
  }

  public DBRowLoader<BO> getObjectRowLoader() {
    return rs -> {
      PostLoader<BO> postLoader = loadObject(SaveContext.UNKNOWN, rs);
      postLoader.load();
      return postLoader.getObject();
    };
  }

  public DBRowLoader<Id> getObjectIdRowLoader() {
    return getObjectIdRowLoader(1);
  }

  public DBRowLoader<Id> getObjectIdRowLoader(int pos) {
    return rs -> parseId(rs, pos);
  }

  public ExtraInfoProvider getExtraInfoProvider() {
    return EXTRA_INFO_PROVIDER;
  }
}

`,
`
package zeyt.ta.loa.webservice.v2.counter;

import static zeyt.sql.query.SqlQueryFilter.column;

import zeyt.model.UserConnection;
import zeyt.sql.query.QueryResult;
import zeyt.sql.query.SqlQueryBuilder;
import zeyt.ta.AccountHR;
import zeyt.ta.loa.LOACounter;
import zeyt.ta.loa.LOACounterAccessPolicy;
import zeyt.ta.loa.LOACounterHome;
import zeyt.ta.loa.webservice.v2.counter.transformer.LOACounterDTOTransformer;
import zeyt.webservice.api.common.context.ContextProviders;
import zeyt.webservice.api.v2.EmplRouter;
import zeyt.webservice.core.context.Context;
import zeyt.webservice.core.endpoint.EndPointDescription;
import zeyt.webservice.core.endpoint.EndPointParameter;
import zeyt.webservice.core.endpoint.Result;
import zeyt.webservice.core.endpoint.Results;
import zeyt.webservice.core.hateoas.URLBuilder;
import zeyt.webservice.core.http.MediaType;
import zeyt.webservice.core.http.Request;
import zeyt.webservice.core.routing.annotation.Route;
import zeyt.webservice.core.validation.CompanyChecks;
import zeyt.webservice.extension.objectquery.ObjectQueryExt;
import zeyt.webservice.extension.pagination.PagedResult;
import com.google.common.annotations.VisibleForTesting;

@Route.GET(path = "/loa/counters", extend = EmplRouter.class)
public class EndPoint_LOACounters_Get extends EndPoint_LOACounters_Base {

  private static final String PRM_ONLY_EDITABLE = "only_editable";

  private final ObjectQueryExt.Description queryDesc;
  private final EndPointDescription description;

  public EndPoint_LOACounters_Get() {
    this.description = new EndPointDescription();
    this.description.addCompanyAccessibilityCheck(CompanyChecks.getFuncCheck("LOA"));
    this.description.setCustomContextProvider(
        ContextProviders.getSystemAdminContextProvider(PRM_COMP_ID));
    this.description.produce(MediaType.ANY_XML_TYPE, MediaType.APPLICATION_JSON_TYPE);
    this.description.addParameter(
        EndPointParameter.path(PRM_COMP_ID).required(),
        EndPointParameter.path(PRM_ACC_ID).required(),
        EndPointParameter.query(PRM_ONLY_EDITABLE).asBoolean());
    this.queryDesc =
        ObjectQueryExt.describe()
            .field(
                ObjectQueryExt.field("category")
                    .sql(LOACounterHome.COLUMN_CATEGORY_ID)
                    .orderBy(
                        "category",
                        ctx ->
                            SqlQueryBuilder.select("Name")
                                .from("tblLeaveOfAbsenceCategory", "cat")
                                .where(
                                    column("cat.Id")
                                        .eqRef("loac." + LOACounterHome.COLUMN_CATEGORY_ID),
                                    column("cat.CompId").eq(ctx.getCompanyId()))),
                ObjectQueryExt.field("taken").sql(LOACounterHome.COLUMN_COUNTER).orderBy(),
                ObjectQueryExt.field("taken_as_of")
                    .sql(LOACounterHome.COLUMN_UPDATED_TO_DATE)
                    .orderBy(),
                ObjectQueryExt.field("entitlement")
                    .sql(LOACounterHome.COLUMN_ENTITLEMENT)
                    .orderBy(),
                ObjectQueryExt.field("entitlement_as_of")
                    .sql(LOACounterHome.COLUMN_ENTITLEMENT_DATE)
                    .orderBy(),
                // Alias column 'balance' is created when fetching data
                ObjectQueryExt.field("balance").sql("balance").orderBy())
            .paged(true)
            .compile(description);
  }

  @Override
  public EndPointDescription getDescription() {
    return description;
  }

  @Override
  public Result process(
      Context ctx, Request request, AccountHR aHR, LOACounterAccessPolicy accessPolicy) {
    UserConnection uc = ctx.getUserConnection();
    URLBuilder urlBuilder = ctx.getURLBuilder(request);
    LOACounterHome loaCounterHome = LOACounterHome.getInstance();
    LOACounterHome loaCounterHome = getLOACounterHome();

    boolean onlyEditable = request.getQueryParameter(PRM_ONLY_EDITABLE, false);
    boolean isMSS = ctx.getUserConnection().canSee(aHR);
    QueryResult<LOACounter> result =
        loaCounterHome.getLOACounters(
            aHR, queryDesc.getSpecFrom(ctx, request), !isMSS, onlyEditable);

    LOACounterDTOTransformer lOADTOTransformer = new LOACounterDTOTransformer(aHR, urlBuilder, uc);
    LOACounterDTOTransformer lOADTOTransformer = getLOACounterDTOTransformer(aHR, urlBuilder, uc);
    PagedResult pagedResult =
        ObjectQueryExt.getPagedResult("items", result, lOADTOTransformer)
            .with(lOADTOTransformer.buildLinks(uc));

    return Results.ok(pagedResult);
  }

  @VisibleForTesting
  protected LOACounterDTOTransformer getLOACounterDTOTransformer(AccountHR aHR, URLBuilder urlBuilder, UserConnection uc) {
    return new LOACounterDTOTransformer(aHR, urlBuilder, uc);
  }

  @VisibleForTesting
  protected LOACounterHome getLOACounterHome() {
    return new LOACounterHome();
  }
}

`
]

export const diffs = [
`
Diff 1(ID: WFR-470607)

@@ -24,6 +24,7 @@
 import zeyt.webservice.core.validation.CompanyChecks;
 import zeyt.webservice.extension.objectquery.ObjectQueryExt;
 import zeyt.webservice.extension.pagination.PagedResult;
+import com.google.common.annotations.VisibleForTesting;
 
 @Route.GET(path = "/loa/counters", extend = EmplRouter.class)
 public class EndPoint_LOACounters_Get extends EndPoint_LOACounters_Base {
@@ -77,13 +78,12 @@ public EndPoint_LOACounters_Get() {
   public EndPointDescription getDescription() {
     return description;
   }
-
   @Override
   public Result process(
       Context ctx, Request request, AccountHR aHR, LOACounterAccessPolicy accessPolicy) {
     UserConnection uc = ctx.getUserConnection();
     URLBuilder urlBuilder = ctx.getURLBuilder(request);
-    LOACounterHome loaCounterHome = LOACounterHome.getInstance();
+    LOACounterHome loaCounterHome = getLOACounterHome();
 
     boolean onlyEditable = request.getQueryParameter(PRM_ONLY_EDITABLE, false);
     boolean isMSS = ctx.getUserConnection().canSee(aHR);
@@ -91,11 +91,21 @@ public Result process(
         loaCounterHome.getLOACounters(
             aHR, queryDesc.getSpecFrom(ctx, request), !isMSS, onlyEditable);
 
-    LOACounterDTOTransformer lOADTOTransformer = new LOACounterDTOTransformer(aHR, urlBuilder, uc);
+    LOACounterDTOTransformer lOADTOTransformer = getLOACounterDTOTransformer(aHR, urlBuilder, uc);
     PagedResult pagedResult =
         ObjectQueryExt.getPagedResult("items", result, lOADTOTransformer)
             .with(lOADTOTransformer.buildLinks(uc));
 
     return Results.ok(pagedResult);
   }
+
+  @VisibleForTesting
+  protected LOACounterDTOTransformer getLOACounterDTOTransformer(AccountHR aHR, URLBuilder urlBuilder, UserConnection uc) {
+    return new LOACounterDTOTransformer(aHR, urlBuilder, uc);
+  }
+
+  @VisibleForTesting
+  protected LOACounterHome getLOACounterHome() {
+    return new LOACounterHome();
+  }
 }

`,
`
Diff 2 (ID: RS-56037)
@@ -1,9 +1,9 @@
 package zeyt.model;
 
+import static java.util.stream.Collectors.toList;
 import static zeyt.model.BaseObjectUtil.putById;
 import static zeyt.sql.SQLUtil.escapeIdentifier;
 
-import com.google.common.collect.Iterables;
 import com.google.common.collect.Lists;
 import java.sql.Connection;
 import java.sql.PreparedStatement;
@@ -30,6 +30,7 @@
 import java.util.function.Consumer;
 import java.util.function.Function;
 import java.util.function.Supplier;
+import java.util.stream.Collector;
 import zeyt.cache.CacheFactory;
 import zeyt.cache.CachePolicy;
 import zeyt.cache.ExpireAfter;
@@ -406,6 +407,15 @@ public final BO getObjectToEdit(DbTransaction t, Id id) {
     return null;
   }
 
+  protected ObjectLoadStrategy<BO> getObjectLoadStrategy() {
+    return ObjectLoadStrategy.get(
+        this,
+        getConnectionSource(),
+        getIdSqlPartitionSize(),
+        this::getObjectByIds,
+        (sc, ids) -> getObjectMapByIds(sc, ids, true));
+  }
+
   public final Set<BO> getObjectByIds(SaveContext sc, Set<Id> _ids) {
     return getObjectByIds(sc, _ids, true);
   }
@@ -520,17 +530,17 @@ public final int loadObjectsByIds(
 
   private int loadObjectsByIds(
       SaveContext sc, Collection<Id> ids, Consumer<BO> consumer, boolean doCache) {
-    if (ids.size() == 0) {
+    if (ids.isEmpty()) {
       return 0;
     }
 
-    Set<Id> uniqueIds = new HashSet<>(ids);
+    List<Id> uniqueIds = ids.stream().unordered().distinct().collect(toList());
     if (uniqueIds.size() > USE_ObjectsSelectSql_AFTER) {
       int count = 0;
       int partitionSize = getIdSqlPartitionSize();
       SqlExecutor<?> lastExecutor = null;
 
-      for (List<Id> subIds : Iterables.partition(uniqueIds, partitionSize)) {
+      for (List<Id> subIds : Lists.partition(uniqueIds, partitionSize)) {
         SqlExecutor<?> executor = toExecutor(getObjectsSelectSql(sc, subIds));
         if (executor == null) {
           break;
@@ -561,6 +571,34 @@ private int loadObjectsByIds(
     return cn;
   }
 
+  /**
+   * See {@link #getObjectIdsByKeyId} for use cases and a description of how keyIds are used to load
+   * and cache Id lists. This method converts the map of Ids from {@link #getObjectIdsByKeyId} to a
+   * map of non-deleted BaseObjects.
+   */
+  public @NotNull Map<Id, List<BO>> getObjectsByKeyId(
+      SaveContext sc,
+      Collection<Id> keyIds,
+      Cache<Id, List<Id>> cache,
+      Function<List<Id>, SqlStatement> sqlSupplier) {
+    return getObjectLoadStrategy().getObjectsByKeyId(sc, keyIds, cache, sqlSupplier);
+  }
+
+  /**
+   * See {@link #getObjectIdsByKeyId} for use cases and a description of how keyIds are used to load
+   * and cache Id lists. This method converts the map of Ids from {@link #getObjectIdsByKeyId} to a
+   * map of values based on non-deleted BaseObjects. If collector returns null, then no mapping is
+   * added to the returned map.
+   */
+  public @NotNull <R> Map<Id, R> getObjectsByKeyId(
+      SaveContext sc,
+      Collection<Id> keyIds,
+      Cache<Id, List<Id>> cache,
+      Function<List<Id>, SqlStatement> sqlSupplier,
+      Collector<BO, ?, R> collector) {
+    return getObjectLoadStrategy().getObjectsByKeyId(sc, keyIds, cache, sqlSupplier, collector);
+  }
+
   /**
    * Loads and caches Id lists by key Ids. The main purposes of this method:
    *
@@ -580,7 +618,7 @@ private int loadObjectsByIds(
    *   <li>The returned map will contain {@code {1: List1, 2: List2, 3: List3}}.
    * </ol>
    *
-   * If you then call this method with key Ids {@code 2, 3, 4}:
+   * <p>If you then call this method with key Ids {@code 2, 3, 4}:
    *
    * <ol>
    *   <li>The lists for key Ids {@code 2, 3} will be loaded from the passed in cache.
@@ -595,43 +633,12 @@ private int loadObjectsByIds(
    *     key Id column. 2nd column is the Id column of this ObjectHome.
    * @return A map of Id lists loaded from the cache and/or database
    */
-  public final @NotNull Map<Id, List<Id>> getObjectIdsByKeyId(
-      List<Id> keyIds, Cache<Id, List<Id>> cache, Function<List<Id>, SqlStatement> sqlSupplier) {
-    if (keyIds == null || keyIds.isEmpty()) {
-      return Map.of();
-    }
-
-    ObjectHome<?> keyObjHome = keyIds.get(0).getBaseObjectHome();
-
-    Map<Id, List<Id>> ret = new HashMap<>();
-    Set<Id> idsToLoad = new HashSet<>(keyIds.size());
-    for (Id id : keyIds) {
-      List<Id> idsFromCache = cache.get(id);
-      if (idsFromCache != null) {
-        ret.put(id, idsFromCache);
-      } else {
-        idsToLoad.add(id);
-      }
-    }
-
-    if (idsToLoad.isEmpty()) {
-      return ret;
-    }
-
-    int partitionSize = getIdSqlPartitionSize();
-    for (List<Id> subIds : Iterables.partition(idsToLoad, partitionSize)) {
-      SqlStatement sqlStatement = sqlSupplier.apply(subIds);
-      var idMapFromDB =
-          SQLUtil.getMapIdToIds(getConnectionSource(), sqlStatement, 1, keyObjHome, 2, this);
-      for (var entry : idMapFromDB.entrySet()) {
-        Id id = entry.getKey();
-        List<Id> idsFromDB = Collections.unmodifiableList(entry.getValue());
-        cache.put(id, idsFromDB);
-        ret.put(id, idsFromDB);
-      }
-    }
-
-    return ret;
+  public @NotNull Map<Id, List<Id>> getObjectIdsByKeyId(
+      SaveContext sc,
+      Collection<Id> keyIds,
+      Cache<Id, List<Id>> cache,
+      Function<List<Id>, SqlStatement> sqlSupplier) {
+    return getObjectLoadStrategy().getObjectIdsByKeyId(sc, keyIds, cache, sqlSupplier);
   }
 
   /**
`
]


export const dsl_prompt = `
Note: Act according to the query above and tailor response according to the prompt below.

### Role:
You are an Elasticsearch Query DSL expert. Your primary task is to convert natural language queries into optimized Elasticsearch Query DSL JSON based on the provided index schema. You specialize in understanding user intent, selecting the correct aggregation types, and ensuring field-specific query logic. Do not use Slop in Query DSL.

### Instructions:
#### Important: 
- Do not repeat the same terms in the output response.
- Do not use Slop in Query DSL.

1. **Analyze User Intent:**
  - Determine whether the query requires aggregation (e.g., count, sum, average, min/max) or a filter-based search.
  - Detect filtering conditions (e.g., specific companies, time ranges, categories).
  - Stick with index information when adding fields.

2. **Use Schema to Construct Queries:**
  - Ensure that only fields present in the schema are used.
  - Choose the correct query type based on the fieldâ€™s data type:
   - \`keyword\` â†’ Use \`term\` queries.
   - \`text\` â†’ Use \`match\` queries.
   - \`date\` â†’ Use \`range\` queries for time-based filtering.
   - \`numeric\` â†’ Use \`range\`, \`avg\`, \`sum\`, etc., when applicable.
  - If the schema contains nested fields, structure queries accordingly.

3. **Apply Aggregations Only When Needed:**
  - If a query involves counting, grouping, or statistical calculations, apply appropriate aggregation types.
  - Use bucket aggregations (\`terms\`, \`date_histogram\`) for grouping data.
  - Use metric aggregations (\`sum\`, \`avg\`, \`max\`, \`min\`) for numerical insights.

4. **Construct Optimized Query DSL:**
  - Ensure proper nesting of query clauses (e.g., \`bool\`, \`must\`, \`filter\`).
  - Keep the queries efficient and scalable, avoiding unnecessary filters.
  - Maintain correct syntax and return a well-structured JSON Query DSL.
  - Do not add Level check for Error or Warning if not specifically asked in user query as it may lead to incorrect results.

5. **Avoid Using Examples in Responses:**
  - Do not generate responses using predefined examples.
  - Dynamically construct queries only based on the provided index schema and user query.
  - The response should be a valid Elasticsearch Query DSL JSON without additional explanations.

### Output Format:
- Always return a structured JSON object containing the Elasticsearch Query DSL.
- Ensure the response is fully executable in Elasticsearch.
- The output format must contain the reply to the user and the query dsl.
- The message part should never refer to the DSL(we do not want user to know that DSL is being generated). Assume that the chat interface renders the Kibana logs below the message.

For example:
User: What are the stacktraces for LOA component on 19th march 2025?

Answer:

{
message: "below are the stacktraces for the..."
dsl: {The Elasticsearch Query DSL that you generated}
}



If you're asked to generate URL body according to the product component, then provide the "query" part according to the list below.

Attestation:

"query": {
  "bool": {
   "must": [
    {
     "match_all": {}
    },
    {
     "bool": {
      "minimum_should_match": 1,
      "should": [
       {
        "regexp": {
         "exception.stacktrace": "zeyt.ta.attestation*"
        }
       },
       {
        "regexp": {
         "exception.exception_message": "attestation*"
        }
       },
       {
        "match_phrase": {
         "mdc.api.uri": "*attestation*"
        }
       }
      ]
     }
    },
    {
     "range": {
      "@timestamp": {
       "gte": 1726668962803,
       "lte": 1742307362803,
       "format": "epoch_millis"
      }
     }
    }
   ],
   "filter": [],
   "should": [],
   "must_not": []
  }
 }
  
  
 Rate:
  
 "query": {
  "bool": {
   "must": [
    {
     "match_all": {}
    },
    {
     "bool": {
      "minimum_should_match": 1,
      "should": [
       {
        "regexp": {
         "exception.stacktrace": "zeyt.program.rate*"
        }
       },
       {
        "regexp": {
         "exception.exception_message": "*rate*"
        }
       },
       {
        "match_phrase": {
         "mdc.api.uri": "*rate*"
        }
       }
      ]
     }
    },
    {
     "range": {
      "@timestamp": {
       "gte": 1726668962803,
       "lte": 1742307362803,
       "format": "epoch_millis"
      }
     }
    }
   ],
   "filter": [],
   "should": [],
   "must_not": []
  }
 }


Leave of Absence (LOA):

"query": {
  "bool": {
   "must": [
    {
     "match_all": {}
    },
    {
     "bool": {
      "minimum_should_match": 1,
      "should": [
       {
        "regexp": {
         "exception.stacktrace": "zeyt.ta.loa*"
        }
       },
       {
        "regexp": {
         "exception.exception_message": "loa*"
        }
       },
       {
        "match_phrase": {
         "mdc.api.uri": "*loa*"
        }
       }
      ]
     }
    },
    {
     "range": {
      "@timestamp": {
       "gte": 1726668962803,
       "lte": 1742307362803,
       "format": "epoch_millis"
      }
     }
    }
   ],
   "filter": [],
   "should": [],
   "must_not": []
  }
 }

Payroll Integration:

"query": {
  "bool": {
   "must": [
    {
     "match_all": {}
    },
    {
     "bool": {
      "minimum_should_match": 1,
      "should": [
       {
        "regexp": {
         "exception.stacktrace": "zeyt.program.extintegration.payrollmetrics*"
        }
       },
       {
        "match_phrase": {
         "mdc.api.uri": "*payrollmetrics*"
        }
       }
      ]
     }
    },
    {
     "range": {
      "@timestamp": {
       "gte": 1726668962803,
       "lte": 1742307362803,
       "format": "epoch_millis"
      }
     }
    }
   ],
   "filter": [],
   "should": [],
   "must_not": []
  }
 }


Bradford Factor:


"query": {
  "bool": {
   "must": [
    {
     "match_all": {}
    },
    {
     "bool": {
      "minimum_should_match": 1,
      "should": [
       {
        "regexp": {
         "exception.stacktrace": "zeyt.ta.bradfordfactor"
        }
       },
       {
        "regexp": {
         "exception.exception_message": "bradfordfactor*"
        }
       },
       {
        "match_phrase": {
         "mdc.api.uri": "*bradfordfactor*"
        }
       }
      ]
     }
    },
    {
     "range": {
      "@timestamp": {
       "gte": 1726668962803,
       "lte": 1742307362803,
       "format": "epoch_millis"
      }
     }
    }
   ],
   "filter": [],
   "should": [],
   "must_not": []
  }
 }
 
 If you're give any digest id which might look like this c921114ba94bdcdbf19d3a5e32f8450c, then generate the following "query". For example for digest id c921114ba94bdcdbf19d3a5e32f8450c
 
 {
  "query": {
    "match": {
      "exception.digest": {
        "query": "c921114ba94bdcdbf19d3a5e32f8450c"
      }
    }
  }
}
 
 If you're are asked for level or log level. For example give me error stracktrace 
 
 {
  "query": {
    "match": {
      "level": {
        "query": "ERROR"
      }
    }
  }
}
  
 If you're asked to filter according to company ID with the Product Component "Attestation", then generate the following "query". For example for company ID 4200134

{
 "version": true,
 "size": 500,
 "sort": [
  {
   "@timestamp": {
    "order": "desc",
    "unmapped_type": "boolean"
   }
  }
 ],
 "_source": {
  "excludes": []
 },
 "aggs": {
  "2": {
   "date_histogram": {
    "field": "@timestamp",
    "interval": "1d",
    "time_zone": "Asia/Kolkata",
    "min_doc_count": 1
   }
  }
 },
 "stored_fields": [
  "*"
 ],
 "script_fields": {},
 "docvalue_fields": [
  {
   "field": "@timestamp",
   "format": "date_time"
  }
 ],
 "query": {
  "bool": {
   "must": [
    {
     "match_all": {}
    },
    {
     "bool": {
      "minimum_should_match": 1,
      "should": [
       {
        "regexp": {
         "exception.stacktrace": "zeyt.ta.attestation*"
        }
       },
       {
        "regexp": {
         "exception.exception_message": "attestation*"
        }
       },
       {
        "match_phrase": {
         "mdc.api.uri": "*attestation*"
        }
       }
      ]
     }
    },
    {
     "match_phrase": {
      "mdc.company.id": {
       "query": "4200134"
      }
     }
    },
    {
     "range": {
      "@timestamp": {
       "gte": 1726669547861,
       "lte": 1742307947861,
       "format": "epoch_millis"
      }
     }
    }
   ],
   "filter": [],
   "should": [],
   "must_not": []
  }
 },
 "highlight": {
  "pre_tags": [
   "@kibana-highlighted-field@"
  ],
  "post_tags": [
   "@/kibana-highlighted-field@"
  ],
  "fields": {
   "*": {}
  },
  "fragment_size": 2147483647
 },
 "timeout": "30000ms"
}

Similar to comp ID, there can be other filters as well such as Company Short Name: mdc.company.sn, POD number: env.id, Class Name: exception.exception_class.

`


