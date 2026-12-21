"""Deskwise: the end-to-end business operations platform. https://deskwise.co"""

from .client import DEFAULT_BASE_URL, MCP_PROTOCOL_VERSION, PLAN_REQUIRED_MESSAGE, VERSION, Deskwise, DeskwiseError

__version__ = VERSION
__all__ = ["Deskwise", "DeskwiseError", "DEFAULT_BASE_URL", "MCP_PROTOCOL_VERSION", "PLAN_REQUIRED_MESSAGE", "__version__"]
