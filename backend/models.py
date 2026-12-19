import os
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import DateTime
from sqlalchemy.engine import URL
from sqlmodel import Field, SQLModel, Session, create_engine

from database import init_database

DATABASE_URL = URL.create(
    "mysql+mysqlconnector",
    username=os.getenv("DB_USER", "root"),
    password=os.getenv("DB_PASSWORD", ""),
    host=os.getenv("DB_HOST", "127.0.0.1"),
    port=int(os.getenv("DB_PORT", "3306")),
    database=os.getenv("DB_NAME", "smart_brand_fusion"),
    query={"charset": "utf8mb4"},
)

engine = create_engine(DATABASE_URL, pool_pre_ping=True)


class User(SQLModel, table=True):
    __tablename__ = "users"

    user_id: str = Field(primary_key=True, max_length=10)
    username: str = Field(max_length=50, unique=True)
    password_hash: str = Field(max_length=255)
    role: str = Field(max_length=20)
    active: bool = Field(default=True)


class Product(SQLModel, table=True):
    __tablename__ = "product"

    id_product: str = Field(primary_key=True, max_length=10)
    product_name: str = Field(max_length=150)
    category: str = Field(max_length=50)
    unit: str = Field(default="แพ็ค", max_length=20)
    stock_qty: int = Field(default=0)
    exported_qty: int = Field(default=0)
    sell_price: Decimal = Field(max_digits=10, decimal_places=2)


class Customer(SQLModel, table=True):
    __tablename__ = "customer"

    customer_id: str = Field(primary_key=True, max_length=10)
    customer_name: str = Field(max_length=150)
    vat_type: str = Field(default="Exclude 7%", max_length=20)
    tax_id: str | None = Field(default=None, max_length=13)
    tel: str | None = Field(default=None, max_length=20)


class Quotation(SQLModel, table=True):
    __tablename__ = "quotations"

    quotation_no: str = Field(primary_key=True, max_length=20)
    customer_id: str = Field(foreign_key="customer.customer_id", max_length=10)
    sales_user_id: str = Field(foreign_key="users.user_id", max_length=10)
    quotation_date: date
    valid_until: date
    subtotal: Decimal = Field(max_digits=10, decimal_places=2)
    vat_amount: Decimal = Field(default=Decimal("0.00"), max_digits=10, decimal_places=2)
    grand_total: Decimal = Field(max_digits=10, decimal_places=2)
    status: str = Field(default="รอลูกค้าอนุมัติ", max_length=40)


class SalesOrder(SQLModel, table=True):
    __tablename__ = "sales_orders"

    order_id: str = Field(primary_key=True, max_length=20)
    quotation_no: str | None = Field(default=None, foreign_key="quotations.quotation_no", max_length=20)
    customer_id: str = Field(foreign_key="customer.customer_id", max_length=10)
    order_date: datetime = Field(default_factory=datetime.now, sa_type=DateTime)
    payment_plan: str = Field(default="full", max_length=10)
    total_terms: int = Field(default=1)
    grand_total: Decimal = Field(max_digits=10, decimal_places=2)
    paid_so_far: Decimal = Field(default=Decimal("0.00"), max_digits=10, decimal_places=2)
    remaining_balance: Decimal = Field(default=Decimal("0.00"), max_digits=10, decimal_places=2)


class OrderItem(SQLModel, table=True):
    __tablename__ = "order_items"

    item_id: int | None = Field(default=None, primary_key=True)
    order_id: str = Field(foreign_key="sales_orders.order_id", max_length=20)
    product_id: str = Field(foreign_key="product.id_product", max_length=10)
    ordered_qty: int
    delivered_qty: int
    shortage_qty: int = Field(default=0)
    unit_price: Decimal = Field(max_digits=10, decimal_places=2)


class DeliveryNote(SQLModel, table=True):
    __tablename__ = "delivery_notes"

    delivery_no: str = Field(primary_key=True, max_length=20)
    order_id: str = Field(foreign_key="sales_orders.order_id", max_length=20)
    delivery_date: datetime = Field(default_factory=datetime.now, sa_type=DateTime)
    delivered_qty_total: int
    shortage_qty_total: int = Field(default=0)
    delivery_status: str = Field(max_length=40)


class Receipt(SQLModel, table=True):
    __tablename__ = "receipts"

    receipt_no: str = Field(primary_key=True, max_length=20)
    order_id: str = Field(foreign_key="sales_orders.order_id", max_length=20)
    term_number: int
    total_terms: int
    amount_paid: Decimal = Field(max_digits=10, decimal_places=2)
    remaining_after: Decimal = Field(default=Decimal("0.00"), max_digits=10, decimal_places=2)
    payment_status: str = Field(default="รอฝ่ายบัญชีออกใบเสร็จ", max_length=40)
    receipt_date: datetime = Field(default_factory=datetime.now, sa_type=DateTime)


class PurchaseOrder(SQLModel, table=True):
    __tablename__ = "purchase_orders"

    po_no: str = Field(primary_key=True, max_length=20)
    product_id: str = Field(foreign_key="product.id_product", max_length=10)
    supplier_name: str = Field(max_length=150)
    ordered_qty: int
    po_date: date
    status: str = Field(default="รอตรวจรับสินค้า", max_length=40)


class GoodsReceipt(SQLModel, table=True):
    __tablename__ = "goods_receipts"

    gr_no: str = Field(primary_key=True, max_length=20)
    po_no: str = Field(foreign_key="purchase_orders.po_no", max_length=20)
    supplier_inv_no: str = Field(max_length=50)
    received_qty: int
    control_01_verified: bool = Field(default=True)
    received_date: datetime = Field(default_factory=datetime.now, sa_type=DateTime)


class Category(SQLModel, table=True):
    __tablename__ = "categories"

    category_name: str = Field(primary_key=True, max_length=50)


class RestockRequest(SQLModel, table=True):
    __tablename__ = "restock_requests"

    req_id: str = Field(primary_key=True, max_length=20)
    product_id: str = Field(max_length=10)
    product_name: str = Field(max_length=150)
    shortage_qty: int
    customer_name: str = Field(max_length=150)
    status: str = Field(default="รอดำเนินการ", max_length=40)
    created_at: datetime = Field(default_factory=datetime.now, sa_type=DateTime)


class ActivityLog(SQLModel, table=True):
    __tablename__ = "activity_logs"

    log_id: int | None = Field(default=None, primary_key=True)
    actor: str = Field(max_length=100)
    action: str = Field(max_length=150)
    detail: str = Field(default="", max_length=255)
    created_at: datetime = Field(default_factory=datetime.now, sa_type=DateTime)


def create_db_and_tables():
    init_database()
    SQLModel.metadata.create_all(engine)
    # Ensure `active` column exists on existing `users` tables created before this migration
    from sqlalchemy import text
    with engine.begin() as conn:
        cols = conn.execute(text("SHOW COLUMNS FROM users LIKE 'active'")).fetchall()
        if not cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE"))


def get_session():
    with Session(engine) as session:
        yield session
